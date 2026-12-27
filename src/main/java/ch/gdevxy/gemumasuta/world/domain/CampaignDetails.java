package ch.gdevxy.gemumasuta.world.domain;

import ch.gdevxy.gemumasuta.shared.Inputs;
import ch.gdevxy.gemumasuta.shared.Language;
import java.util.List;

/**
 * The constructor accepts whatever was stored. What a game master writes goes through {@link #written}.
 *
 * @param language null when nobody chose one
 */
public record CampaignDetails(String title, String premise, String tone, List<String> players, Language language) {

	private static final int LONGEST_NAME = 200;
	private static final int LONGEST_TEXT = 5000;
	private static final int MOST_PLAYERS = 20;

	public static CampaignDetails written(String title, String premise, String tone, List<String> players, Language language) {
		return new CampaignDetails(Inputs.requiredText("The title", title, LONGEST_NAME),
				Inputs.text("The premise", premise, LONGEST_TEXT),
				Inputs.text("The tone", tone, LONGEST_TEXT),
				Inputs.list("Players", players, MOST_PLAYERS).stream()
						.map(player -> Inputs.text("A player's name", player, LONGEST_NAME))
						.filter(player -> !player.isEmpty()).toList(), language);
	}

	/** Whoever says nothing about the language does not change it. */
	CampaignDetails unlessChosen(Language before) {
		return language == null ? new CampaignDetails(title, premise, tone, players, before) : this;
	}
}
