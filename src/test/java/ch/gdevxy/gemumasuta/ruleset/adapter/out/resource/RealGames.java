package ch.gdevxy.gemumasuta.ruleset.adapter.out.resource;

import ch.gdevxy.gemumasuta.ruleset.domain.Game;
import java.io.IOException;
import java.io.UncheckedIOException;
import java.util.List;
import org.springframework.core.io.support.PathMatchingResourcePatternResolver;

/** Every game as its file says it, hidden ones included. */
public final class RealGames {

	private static final List<Game> GAMES = read("games");

	private RealGames() {
	}

	public static List<Game> all() {
		return GAMES;
	}

	public static Game called(String key) {
		return GAMES.stream().filter(game -> game.system().key().value().equals(key)).findFirst().orElseThrow();
	}

	/** Made-up games: one is offered, one is retired and one is hidden. */
	public static List<Game> madeUp() {
		return read("test-games");
	}

	/** A made-up game with two kinds of damage. Skin decides who is out, and nerve does not. */
	public static Game withTwoKindsOfDamage() {
		return read("graded-games").getFirst();
	}

	private static List<Game> read(String folder) {
		try {
			return new YamlGames(new PathMatchingResourcePatternResolver(), folder).all();
		} catch (IOException e) {
			throw new UncheckedIOException(e);
		}
	}
}
