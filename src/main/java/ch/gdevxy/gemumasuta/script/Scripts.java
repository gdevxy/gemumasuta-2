package ch.gdevxy.gemumasuta.script;

import ch.gdevxy.gemumasuta.script.SessionView.SceneView;
import ch.gdevxy.gemumasuta.shared.GmId;
import ch.gdevxy.gemumasuta.world.CampaignId;
import ch.gdevxy.gemumasuta.world.Track;
import com.fasterxml.jackson.annotation.JsonInclude.Include;
import com.fasterxml.jackson.annotation.JsonInclude;
import java.util.List;
import java.util.UUID;

/** How other contexts read, extend and rewrite a script. Unknown or foreign sessions are NotFoundException. */
public interface Scripts {

	/** By number. */
	List<SessionCard> cards(GmId gm, CampaignId campaign);

	SessionView view(GmId gm, SessionId session);

	/** Every session of the campaign with its scenes, by number. */
	List<SessionView> all(GmId gm, CampaignId campaign);

	/** Keeps the session from being removed until the transaction ends, for those who store something about it. */
	void hold(GmId gm, SessionId session);

	/**
	 * Refuses when the story or the game master has as many sessions as they can have.
	 *
	 * @return the session's scenes in the order given, whose ids and versions are assigned here, without people and
	 * secrets the campaign does not have
	 */
	SessionView create(GmId gm, NewSession session);

	/** Puts the scene at the end of the session, without people and secrets the campaign does not have. */
	SceneView addScene(GmId gm, SessionId session, NewScene scene);

	/** Rewrites what is written before the scenes. Those stay as they are, whatever is given. An old version is a StaleVersionException. */
	SessionView rewrite(GmId gm, SessionId session, NewSession head, long readVersion);

	/** Without people and secrets the campaign does not have. Its own picture stays. An old version is a StaleVersionException. */
	SceneView rewriteScene(GmId gm, SessionId session, UUID scene, NewScene text, long readVersion);

	/** Refuses when the session has as many scenes as it can have. Stores nothing. */
	void checkRoomForScene(GmId gm, SessionId session);

	/**
	 * Refuses what {@link #create} would refuse, without looking whether the campaign, people and secrets exist. Stores nothing.
	 *
	 * @return the session as it would be kept
	 */
	NewSession check(NewSession session);

	/** @return the scene as it would be kept */
	NewScene check(NewScene scene);

	record NewSession(CampaignId campaign, String title, String recap, String opening, List<Hour> timeline,
			List<NewScene> scenes) {
	}

	/**
	 * @param atmosphere null for the usual one of its place
	 * @param music null when nothing is said about it, and then a scene that is rewritten keeps what it has
	 */
	record NewScene(String name, String place, Mood mood, Atmosphere atmosphere, List<String> readAloud,
			List<Detail> lookCloser, List<Detail> notes, List<UUID> people, List<UUID> secrets, List<String> moments,
			SessionView.FightView fight, @JsonInclude(Include.NON_NULL) List<Track> music) {

		public NewScene(String name, String place, Mood mood, Atmosphere atmosphere, List<String> readAloud, List<Detail> lookCloser, List<Detail> notes,
				List<UUID> people, List<UUID> secrets, List<String> moments, SessionView.FightView fight) {
			this(name, place, mood, atmosphere, readAloud, lookCloser, notes, people, secrets, moments, fight, null);
		}

		public static NewScene of(SceneView scene) {
			return new NewScene(scene.name(), scene.place(), scene.mood(), scene.atmosphere(), scene.readAloud(), scene.lookCloser(), scene.notes(), scene.people(),
					scene.secrets(), scene.moments(), scene.fight(), scene.music());
		}
	}
}
