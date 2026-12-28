package ch.gdevxy.gemumasuta.script.application;

import ch.gdevxy.gemumasuta.illustration.PicturesOfPlaces;
import ch.gdevxy.gemumasuta.illustration.PicturesOfPlaces.Place;
import ch.gdevxy.gemumasuta.script.Atmosphere;
import ch.gdevxy.gemumasuta.script.Scripts;
import ch.gdevxy.gemumasuta.script.SessionCard;
import ch.gdevxy.gemumasuta.script.SessionId;
import ch.gdevxy.gemumasuta.script.SessionRemoved;
import ch.gdevxy.gemumasuta.script.SessionView;
import ch.gdevxy.gemumasuta.script.SessionView.FightView;
import ch.gdevxy.gemumasuta.script.SessionView.SceneView;
import ch.gdevxy.gemumasuta.script.domain.Cast;
import ch.gdevxy.gemumasuta.script.domain.Fight;
import ch.gdevxy.gemumasuta.script.domain.Scene;
import ch.gdevxy.gemumasuta.script.domain.SceneText;
import ch.gdevxy.gemumasuta.script.domain.Scenes;
import ch.gdevxy.gemumasuta.script.domain.Session;
import ch.gdevxy.gemumasuta.script.domain.SessionHead;
import ch.gdevxy.gemumasuta.script.domain.Sessions;
import ch.gdevxy.gemumasuta.shared.GmId;
import ch.gdevxy.gemumasuta.shared.InvalidInputException;
import ch.gdevxy.gemumasuta.shared.NotFoundException;
import ch.gdevxy.gemumasuta.world.CampaignId;
import ch.gdevxy.gemumasuta.world.WorldView.PersonView;
import ch.gdevxy.gemumasuta.world.WorldView.SecretView;
import ch.gdevxy.gemumasuta.world.Worlds;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.UUID;
import java.util.stream.Collectors;
import lombok.RequiredArgsConstructor;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

@Service
@Transactional
@RequiredArgsConstructor
public class ScriptService implements Scripts {

	private final Worlds worlds;
	private final Sessions sessions;
	private final Scenes scenes;
	private final PicturesOfPlaces pictures;
	private final ApplicationEventPublisher events;

	@Override
	@Transactional(readOnly = true)
	public List<SessionCard> cards(GmId gm, CampaignId campaign) {
		cast(gm, campaign);
		return sessions.ofCampaign(gm, campaign).stream()
				.map(session -> new SessionCard(session.id(), session.number(), session.head().title(), session.sceneOrder().size()))
				.toList();
	}

	@Override
	@Transactional(readOnly = true)
	public SessionView view(GmId gm, SessionId id) {
		var session = sessions.find(gm, id).orElseThrow(ScriptService::noSession);
		return ScriptViews.of(session, scenes.of(session), cast(gm, session.campaign()));
	}

	@Override
	@Transactional(readOnly = true)
	public List<SessionView> all(GmId gm, CampaignId campaign) {
		var cast = cast(gm, campaign);
		return sessions.ofCampaign(gm, campaign).stream().map(session -> ScriptViews.of(session, scenes.of(session), cast)).toList();
	}

	@Override
	@Transactional(propagation = Propagation.MANDATORY)
	public void hold(GmId gm, SessionId id) {
		if (!sessions.hold(gm, id)) {
			throw noSession();
		}
	}

	/**
	 * Reserves the campaign before looking whether it still exists. If its removal was committed by then, nothing is
	 * found. If not, {@link #removeAll} runs after this transaction and removes the new session too.
	 */
	@Override
	public SessionView create(GmId gm, NewSession draft) {
		sessions.reserve(draft.campaign());
		var cast = cast(gm, draft.campaign());
		var head = headOf(draft);
		sessions.reserve(gm);
		Session.checkRoomForAnother(sessions.count(draft.campaign()), sessions.count(gm));
		var session = Session.begin(gm, draft.campaign(), sessions.nextNumber(draft.campaign()), head);
		var written = new ArrayList<Scene>();
		for (var sceneDraft : scenesOf(draft)) {
			var scene = Scene.begin(session, cast.onlyKnown(textOf(sceneDraft)));
			session = session.add(scene.id());
			written.add(scene);
		}
		sessions.add(session);
		written.forEach(scenes::add);
		return ScriptViews.of(session, written, cast);
	}

	@Override
	@Transactional(propagation = Propagation.SUPPORTS)
	public NewSession check(NewSession draft) {
		var head = headOf(draft);
		return new NewSession(draft.campaign(), head.title(), head.recap(), head.opening(), head.timeline(),
				scenesOf(draft).stream().map(this::check).toList());
	}

	@Override
	@Transactional(propagation = Propagation.SUPPORTS)
	public NewScene check(NewScene draft) {
		return ScriptViews.draftOf(textOf(draft));
	}

	@Override
	@Transactional(readOnly = true)
	public void checkRoomForScene(GmId gm, SessionId id) {
		sessions.find(gm, id).orElseThrow(ScriptService::noSession).checkRoomForScene();
	}

	@Override
	public SessionView rewrite(GmId gm, SessionId id, NewSession head, long readVersion) {
		return rewrite(gm, id, headOf(head), List.of(), readVersion);
	}

	public SessionView rewrite(GmId gm, SessionId id, SessionHead head, List<UUID> sceneOrder, long readVersion) {
		var session = lock(gm, id).rewrite(head, sceneOrder, readVersion);
		var cast = cast(gm, session.campaign());
		sessions.update(session);
		return ScriptViews.of(session, scenes.of(session), cast);
	}

	public void remove(GmId gm, SessionId id) {
		sessions.remove(lock(gm, id));
		events.publishEvent(new SessionRemoved(id));
	}

	public void removeAll(CampaignId campaign) {
		sessions.reserve(campaign);
		announce(sessions.removeAll(campaign));
	}

	public void removeAll(GmId gm) {
		sessions.reserve(gm);
		announce(sessions.removeAll(gm));
	}

	private void announce(List<SessionId> removed) {
		removed.forEach(id -> events.publishEvent(new SessionRemoved(id)));
	}

	@Override
	public SceneView addScene(GmId gm, SessionId id, NewScene draft) {
		var session = lock(gm, id);
		var cast = cast(gm, session.campaign());
		var scene = Scene.begin(session, cast.onlyKnown(textOf(draft)));
		sessions.update(session.add(scene.id()));
		scenes.add(scene);
		return ScriptViews.of(scene, cast);
	}

	@Override
	public SceneView rewriteScene(GmId gm, SessionId id, UUID sceneId, NewScene draft, long readVersion) {
		var session = sessions.find(gm, id).orElseThrow(ScriptService::noSession);
		var cast = cast(gm, session.campaign());
		return keep(lockScene(session, sceneId).rewrite(cast.onlyKnown(textOf(draft)), readVersion), cast);
	}

	/** @param picture null for none. One that the campaign does not have is left out, so that the words are kept all the same */
	public SceneView rewriteScene(GmId gm, SessionId id, UUID sceneId, NewScene draft, UUID picture, long readVersion) {
		var session = sessions.find(gm, id).orElseThrow(ScriptService::noSession);
		var cast = cast(gm, session.campaign());
		var scene = lockScene(session, sceneId);
		var known = picture == null || picture.equals(scene.picture()) || pictures.has(gm, session.campaign(), picture);
		return keep(scene.rewrite(cast.onlyKnown(textOf(draft)), known ? picture : null, readVersion), cast);
	}

	private SceneView keep(Scene scene, Cast cast) {
		scenes.update(scene);
		return ScriptViews.of(scene, cast);
	}

	/** @return what a painter needs to know about the place, and nothing that only the game master knows */
	@Transactional(readOnly = true)
	public String describePicture(GmId gm, SessionId id, UUID sceneId) {
		var session = sessions.find(gm, id).orElseThrow(ScriptService::noSession);
		var scene = scenes.of(session).stream().filter(one -> one.id().equals(sceneId)).findFirst().orElseThrow(ScriptService::noScene);
		return pictures.describe(gm, session.campaign(), placeOf(scene.text()));
	}

	private static Place placeOf(SceneText text) {
		var atmosphere = text.atmosphere() == null ? new Atmosphere(null, null, null) : text.atmosphere();
		return new Place(text.name(), text.place(), inWords(text.mood()), inWords(atmosphere.time()), inWords(atmosphere.season()),
				inWords(atmosphere.weather()), text.readAloud());
	}

	private static String inWords(Enum<?> choice) {
		return choice == null ? null : choice.name().toLowerCase(Locale.ROOT).replace('_', ' ');
	}

	public void removeScene(GmId gm, SessionId id, UUID sceneId) {
		var session = lock(gm, id);
		scenes.remove(lockScene(session, sceneId));
		sessions.update(session.remove(sceneId));
	}

	private Session lock(GmId gm, SessionId id) {
		return sessions.lock(gm, id).orElseThrow(ScriptService::noSession);
	}

	private Scene lockScene(Session session, UUID id) {
		return scenes.lock(session, id).orElseThrow(ScriptService::noScene);
	}

	private Cast cast(GmId gm, CampaignId campaign) {
		var world = worlds.view(gm, campaign);
		return new Cast(world.people().stream().map(PersonView::id).collect(Collectors.toSet()),
				world.secrets().stream().map(SecretView::id).collect(Collectors.toSet()));
	}

	private static SessionHead headOf(NewSession draft) {
		return SessionHead.written(draft.title(), draft.recap(), draft.opening(), draft.timeline());
	}

	private static List<NewScene> scenesOf(NewSession draft) {
		return draft.scenes() == null ? List.of() : draft.scenes();
	}

	private static SceneText textOf(NewScene draft) {
		if (draft == null) {
			throw new InvalidInputException("One scene is empty.");
		}
		return SceneText.written(draft.name(), draft.place(), draft.mood(), draft.atmosphere(), draft.readAloud(), draft.lookCloser(), draft.notes(), draft.people(),
				draft.secrets(), draft.moments(), fightOf(draft.fight())).withMusic(draft.music());
	}

	private static Fight fightOf(FightView fight) {
		return fight == null ? null : Fight.written(fight.name(), fight.begin(), fight.plan(), fight.twist(), fight.endings(),
				fight.map(), fight.foes(), fight.playerSpots());
	}

	private static NotFoundException noSession() {
		return new NotFoundException("Session");
	}

	private static NotFoundException noScene() {
		return new NotFoundException("Scene");
	}
}
