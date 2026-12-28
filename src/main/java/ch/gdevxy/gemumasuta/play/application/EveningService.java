package ch.gdevxy.gemumasuta.play.application;

import ch.gdevxy.gemumasuta.play.EveningView;
import ch.gdevxy.gemumasuta.play.Evenings;
import ch.gdevxy.gemumasuta.play.domain.BattleRepository;
import ch.gdevxy.gemumasuta.play.domain.Evening;
import ch.gdevxy.gemumasuta.play.domain.EveningRepository;
import ch.gdevxy.gemumasuta.play.domain.Improvisation;
import ch.gdevxy.gemumasuta.play.domain.LastPlayed;
import ch.gdevxy.gemumasuta.play.domain.Story;
import ch.gdevxy.gemumasuta.script.Scripts;
import ch.gdevxy.gemumasuta.script.SessionId;
import ch.gdevxy.gemumasuta.shared.GmId;
import ch.gdevxy.gemumasuta.shared.NotFoundException;
import ch.gdevxy.gemumasuta.world.CampaignId;
import ch.gdevxy.gemumasuta.world.WorldView.Origin;
import ch.gdevxy.gemumasuta.world.WorldView.SecretView;
import ch.gdevxy.gemumasuta.world.Worlds;
import java.util.List;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;
import java.util.function.BiConsumer;
import java.util.stream.Collectors;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@Transactional
@RequiredArgsConstructor
public class EveningService implements Evenings {

	private final Stories stories;
	private final Worlds worlds;
	private final Scripts scripts;
	private final EveningRepository evenings;
	private final BattleRepository battles;
	private final TableAnnouncer tables;
	private final EveningViews views;
	private final FindPages findPages;
	private final Diary diary;

	@Override
	@Transactional(readOnly = true)
	public Optional<EveningView> of(GmId gm, SessionId session) {
		var story = stories.of(gm, session);
		return evenings.find(gm, session).map(evening -> views.of(evening, story));
	}

	@Override
	@Transactional(readOnly = true)
	public Set<UUID> learned(GmId gm, CampaignId campaign) {
		var secrets = worlds.view(gm, campaign).secrets().stream().map(SecretView::id).collect(Collectors.toSet());
		return evenings.learned(gm, campaign).stream().filter(secrets::contains).collect(Collectors.toUnmodifiableSet());
	}

	@Transactional(readOnly = true)
	public List<LastPlayed> lastPlayed(GmId gm) {
		return evenings.lastPlayed(gm);
	}

	/** A session that is held cannot be removed before the evening is there to be removed with it. */
	public EveningView start(GmId gm, SessionId session) {
		scripts.hold(gm, session);
		var story = stories.of(gm, session);
		evenings.addIfFirst(Evening.begin(gm, story.session().campaignId(), session));
		var evening = evenings.find(gm, session).orElseThrow(EveningService::noEvening);
		diary.played(evening);
		return views.of(evening, story);
	}

	public void discard(GmId gm, SessionId session) {
		stories.of(gm, session);
		removeAll(evenings.lockAll(session));
	}

	public void removeAll(SessionId session) {
		removeAll(evenings.lockAll(session));
	}

	public void removeAll(CampaignId campaign) {
		removeAll(evenings.lockAll(campaign));
	}

	public void removeAll(GmId gm) {
		removeAll(evenings.lockAll(gm));
	}

	public EveningView enter(GmId gm, UUID id, UUID scene) {
		return change(gm, id, (evening, story) -> evening.enter(story.scene(scene)));
	}

	public EveningView readUpTo(GmId gm, UUID id, UUID scene, int paragraphs) {
		return change(gm, id, (evening, story) -> evening.readUpTo(story.scene(scene), paragraphs));
	}

	public EveningView moveClockTo(GmId gm, UUID id, int hour) {
		return change(gm, id, (evening, story) -> evening.moveClockTo(hour, story));
	}

	public EveningView learn(GmId gm, UUID id, UUID secret) {
		return change(gm, id, (evening, story) -> evening.learn(secret, story, evenings.learned(gm, evening.campaign())));
	}

	/** Takes the secret back in every session of the campaign. */
	public EveningView unlearn(GmId gm, UUID id, UUID secret) {
		var campaign = evenings.find(gm, id).orElseThrow(EveningService::noEvening).campaign();
		var all = evenings.lockAll(campaign);
		all.stream().filter(evening -> evening.unlearn(secret)).forEach(evenings::update);
		var evening = all.stream().filter(other -> other.id().equals(id)).findFirst().orElseThrow(EveningService::noEvening);
		diary.played(evening);
		return views.of(evening, stories.of(gm, evening.session()));
	}

	public EveningView improvise(GmId gm, UUID id, UUID scene, Improvisation words) {
		var checked = words.withPagesFrom(findPages.known(gm, words.finds()).keySet());
		return change(gm, id, (evening, story) -> evening.improvise(story.scene(scene), checked));
	}

	public EveningView keep(GmId gm, UUID id, UUID cue) {
		return change(gm, id, (evening, _) -> evening.keep(cue)
				.ifPresent(fact -> worlds.remember(gm, evening.campaign(), fact, Origin.INVENTED)));
	}

	public EveningView keepFind(GmId gm, UUID id, UUID cue, UUID find) {
		return change(gm, id, (evening, _) -> evening.keepFind(cue, find));
	}

	public EveningView discardCue(GmId gm, UUID id, UUID cue) {
		return change(gm, id, (evening, _) -> evening.discard(cue));
	}

	public EveningView note(GmId gm, UUID id, String text) {
		return change(gm, id, (evening, _) -> evening.note(text));
	}

	private EveningView change(GmId gm, UUID id, BiConsumer<Evening, Story> command) {
		var evening = evenings.lock(gm, id).orElseThrow(EveningService::noEvening);
		var story = stories.of(gm, evening.session());
		command.accept(evening, story);
		evenings.update(evening);
		diary.played(evening);
		return views.of(evening, story);
	}

	private void removeAll(List<Evening> removed) {
		for (var evening : removed) {
			Optional.ofNullable(evening.battle()).flatMap(battle -> battles.find(evening.owner(), battle)).ifPresent(tables::closed);
			evenings.remove(evening);
		}
	}

	static NotFoundException noEvening() {
		return new NotFoundException("Evening");
	}
}
