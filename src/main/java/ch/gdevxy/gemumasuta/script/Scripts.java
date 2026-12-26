package ch.gdevxy.gemumasuta.script;

import ch.gdevxy.gemumasuta.script.SessionView.SceneView;
import ch.gdevxy.gemumasuta.shared.GmId;
import ch.gdevxy.gemumasuta.world.CampaignId;
import java.util.List;
import java.util.UUID;

/** How other contexts read and extend a script. Unknown or foreign sessions are NotFoundException. */
public interface Scripts {

	/** By number. */
	List<SessionCard> cards(GmId gm, CampaignId campaign);

	SessionView view(GmId gm, SessionId session);

	/** Keeps the session from being removed until the transaction ends, for those who store something about it. */
	void hold(GmId gm, SessionId session);

	/**
	 * @return the session's scenes in the order given, whose ids and versions are assigned here, without people and
	 * secrets the campaign does not have
	 */
	SessionView create(GmId gm, NewSession session);

	/** Puts the scene at the end of the session, without people and secrets the campaign does not have. */
	SceneView addScene(GmId gm, SessionId session, NewScene scene);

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

	record NewScene(String name, String place, Mood mood, List<String> readAloud,
			List<Detail> lookCloser, List<Detail> notes, List<UUID> people, List<UUID> secrets, List<String> moments,
			SessionView.FightView fight) {
	}
}
