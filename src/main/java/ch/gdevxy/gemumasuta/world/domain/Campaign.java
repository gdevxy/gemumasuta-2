package ch.gdevxy.gemumasuta.world.domain;

import ch.gdevxy.gemumasuta.ruleset.GameKey;
import ch.gdevxy.gemumasuta.shared.GmId;
import ch.gdevxy.gemumasuta.shared.InvalidInputException;
import ch.gdevxy.gemumasuta.shared.StaleVersionException;
import ch.gdevxy.gemumasuta.world.CampaignId;

public record Campaign(CampaignId id, GmId gm, GameKey game, CampaignDetails details, long version) {

	private static final int MOST_PEOPLE = 300;
	private static final int MOST_SECRETS = 300;
	private static final int MOST_FACTS = 2000;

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
		return new Campaign(id, gm, game, details, version + 1);
	}

	public void checkRoomForPeople(int count) {
		Limits.room("People in one campaign", count, MOST_PEOPLE);
	}

	public void checkRoomForSecrets(int count) {
		Limits.room("Secrets in one campaign", count, MOST_SECRETS);
	}

	public void checkRoomForFacts(int count) {
		Limits.room("Facts in one campaign", count, MOST_FACTS);
	}
}
