package ch.gdevxy.gemumasuta.bookshelf.domain.layout;

import ch.gdevxy.gemumasuta.ruleset.CreatureSigns;
import java.util.List;
import java.util.regex.Pattern;

/** Says that a text looks like the description of a creature. It can be wrong. */
final class CreatureHint {

	private static final int NEAR_THE_HEADING = 2;

	private record Game(List<Pattern> signs, int enough) {
	}

	private final List<Game> games;

	CreatureHint(List<CreatureSigns> signs) {
		games = signs.stream().map(game -> new Game(game.signs().stream().map(Pattern::compile).toList(), game.enough())).toList();
	}

	/**
	 * @param first what stands directly below the heading, before any other
	 * @param whole everything below the heading
	 */
	boolean matches(String first, String whole) {
		return games.stream().anyMatch(game -> count(game, first) >= NEAR_THE_HEADING && count(game, whole) >= game.enough());
	}

	private static long count(Game game, String text) {
		return game.signs().stream().filter(sign -> sign.matcher(text).find()).count();
	}
}
