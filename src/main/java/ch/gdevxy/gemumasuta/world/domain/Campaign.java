package ch.gdevxy.gemumasuta.world.domain;

import ch.gdevxy.gemumasuta.ruleset.GameKey;
import ch.gdevxy.gemumasuta.shared.GmId;
import ch.gdevxy.gemumasuta.shared.InvalidInputException;
import ch.gdevxy.gemumasuta.shared.StaleVersionException;
import ch.gdevxy.gemumasuta.world.CampaignId;

public record Campaign(CampaignId id, GmId gm, GameKey game, CampaignDetails details, long version) {

	public static final int MOST_PEOPLE = 300;
	public static final int MOST_SECRETS = 300;
	private static final int MOST_CAMPAIGNS = 200;
	private static final int MOST_FACTS = 2000;

	public static void checkRoomForAnother(int owned) {
		if (owned >= MOST_CAMPAIGNS) {
			throw new InvalidInputException("You already have %d campaigns, which is the most. Remove one you no longer need first"
					.formatted(MOST_CAMPAIGNS));
		}
	}

	public static Campaign begin(GmId gm, GameKey game, CampaignDetails details) {
		return new Campaign(CampaignId.random(), gm, game, details, 0);
	}

	public Campaign revise(GameKey game, CampaignDetails details, long readVersion) {
		if (readVersion != version) {
			throw new StaleVersionException("This campaign");
		}
		if (!this.game.equals(game)) {
			throw new InvalidInputException("A campaign keeps the game it was started with");
		}
		return new Campaign(id, gm, game, details.unlessChosen(this.details.language()), version + 1);
	}

	public void checkRoomForPeople(int count) {
		checkRoom("People in one campaign", count, MOST_PEOPLE);
	}

	public void checkRoomForSecrets(int count) {
		checkRoom("Secrets in one campaign", count, MOST_SECRETS);
	}

	public void checkRoomForFacts(int count) {
		checkRoom("Facts in one campaign", count, MOST_FACTS);
	}

	private static void checkRoom(String what, int count, int most) {
		if (count > most) {
			throw new InvalidInputException("%s: %d is the most".formatted(what, most));
		}
	}
}
