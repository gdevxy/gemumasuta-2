package ch.gdevxy.gemumasuta.world;

import ch.gdevxy.gemumasuta.ruleset.GameKey;
import ch.gdevxy.gemumasuta.shared.GmId;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;

/** How other contexts read and extend a world. Unknown or foreign campaigns are NotFoundException. */
public interface Worlds {

	WorldView view(GmId gm, CampaignId campaign);

	/** Creates a campaign with its people and secrets, which keep the ids given here. */
	CampaignId create(GmId gm, NewWorld world);

	void remember(GmId gm, CampaignId campaign, String fact, WorldView.Origin origin);

	/**
	 * @param picture null takes the portrait away
	 * @return the portrait this one replaced, which nobody else is told about
	 */
	Optional<UUID> givePortrait(GmId gm, CampaignId campaign, UUID person, UUID picture);

	record NewWorld(GameKey game, String title, String premise, String tone, List<String> players,
			List<NewPerson> people, List<WorldView.SecretView> secrets) {
	}

	record NewPerson(UUID id, String name, String role, boolean group, String wants, String fears, String look,
			String voice, String hello, List<WorldView.Line> ask, List<WorldView.Line> push, String never,
			Map<String, String> sheet, List<WorldView.Skill> skills, List<WorldView.Attack> attacks, String gear) {
	}
}
