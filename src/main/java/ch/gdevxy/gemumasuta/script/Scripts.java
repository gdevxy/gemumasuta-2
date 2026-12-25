package ch.gdevxy.gemumasuta.script;

import ch.gdevxy.gemumasuta.shared.GmId;
import ch.gdevxy.gemumasuta.world.CampaignId;
import java.util.List;
import java.util.UUID;

/** How other contexts read and extend a script. Unknown or foreign sessions are NotFoundException. */
public interface Scripts {

	SessionView view(GmId gm, SessionId session);

	/** @return the session's scenes in the order given, whose ids and versions are assigned here */
	SessionView create(GmId gm, NewSession session);

	record NewSession(CampaignId campaign, String title, String recap, String opening, List<SessionView.Hour> timeline,
			List<NewScene> scenes) {
	}

	record NewScene(String name, String place, SessionView.Mood mood, List<String> readAloud,
			List<SessionView.Detail> lookCloser, List<UUID> people, List<UUID> secrets, List<String> moments,
			SessionView.FightView fight) {
	}
}
