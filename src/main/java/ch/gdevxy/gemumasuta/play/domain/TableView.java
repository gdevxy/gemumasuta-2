package ch.gdevxy.gemumasuta.play.domain;

import ch.gdevxy.gemumasuta.ruleset.GameKey;
import ch.gdevxy.gemumasuta.script.BattleMap;
import java.util.List;
import java.util.UUID;

/**
 * What players may see (ADR 006). Mirrors {@code TableView} in frontend/src/api/contract.ts.
 *
 * @param picture differs whenever the picture of the place does, or null without one
 */
public record TableView(GameKey game, int round, UUID turnOf, BattleMap map, String picture, List<Token> tokens,
		List<Area> areas) {

	public record Token(UUID id, String name, int x, int y, boolean player, boolean ally, UUID portraitId, Condition condition, int space,
			List<String> marks) {
	}
}
