package ch.gdevxy.gemumasuta.world.domain;

import java.util.List;

public record CampaignDetails(String title, String premise, String tone, List<String> players) {

	private static final int MOST_PLAYERS = 20;

	public CampaignDetails {
		title = Limits.requiredText("The title", title, Limits.NAME);
		premise = Limits.text("The premise", premise, Limits.LONG_TEXT);
		tone = Limits.text("The tone", tone, Limits.LONG_TEXT);
		players = Limits.list("Players", players, MOST_PLAYERS).stream()
				.map(player -> Limits.text("A player's name", player, Limits.NAME))
				.filter(player -> !player.isEmpty()).toList();
	}
}
