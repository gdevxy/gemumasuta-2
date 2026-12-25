package ch.gdevxy.gemumasuta.script;

import ch.gdevxy.gemumasuta.shared.GmId;
import ch.gdevxy.gemumasuta.world.CampaignId;
import java.util.List;
import java.util.UUID;

/** How other contexts read and extend a script. Unknown or foreign sessions are NotFoundException. */
public interface Scripts {

	SessionView view(GmId gm, SessionId session);

	/** Keeps the session from being removed until the transaction ends, for those who store something about it. */
	void hold(GmId gm, SessionId session);

	/**
	 * @return the session's scenes in the order given, whose ids and versions are assigned here, without people and
	 * secrets the campaign does not have
	 */
	SessionView create(GmId gm, NewSession session);

	record NewSession(CampaignId campaign, String title, String recap, String opening, List<Hour> timeline,
			List<NewScene> scenes) {
	}

	record NewScene(String name, String place, Mood mood, List<String> readAloud,
			List<Detail> lookCloser, List<Detail> notes, List<UUID> people, List<UUID> secrets, List<String> moments,
			SessionView.FightView fight) {
	}
}
