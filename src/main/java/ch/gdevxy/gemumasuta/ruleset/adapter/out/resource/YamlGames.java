package ch.gdevxy.gemumasuta.ruleset.adapter.out.resource;

import ch.gdevxy.gemumasuta.ruleset.domain.Game;
import ch.gdevxy.gemumasuta.ruleset.domain.Games;
import java.io.IOException;
import java.util.Comparator;
import java.util.HashMap;
import java.util.List;
import java.util.stream.Stream;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.core.io.Resource;
import org.springframework.core.io.support.ResourcePatternResolver;
import org.springframework.stereotype.Component;

/** Reads every game when the application starts, and refuses to start with a broken one. */
@Component
class YamlGames implements Games {

	private static final String FOLDER = "games";

	private final List<Game> games;

	@Autowired
	YamlGames(ResourcePatternResolver resources) throws IOException {
		this(resources, FOLDER);
	}

	YamlGames(ResourcePatternResolver resources, String folder) throws IOException {
		var reader = new GameReader();
		var files = new HashMap<String, String>();
		this.games = Stream.of(resources.getResources("classpath:" + folder + "/*/*.yaml"))
				.map(file -> {
					var name = name(file, folder);
					var game = reader.read(file, name);
					var other = files.putIfAbsent(game.system().key().value(), name);
					if (other != null) {
						throw GameReader.broken(name, "its key \"%s\" belongs to %s".formatted(game.system().key().value(), other), null);
					}
					return game;
				})
				.sorted(Comparator.comparingInt(Game::position).thenComparing(game -> game.system().key().value()))
				.toList();
		if (games.isEmpty()) {
			throw new IllegalStateException("There are no games in " + folder);
		}
	}

	@Override
	public List<Game> all() {
		return games;
	}

	/** Many games call their file after an edition, so the family belongs to its name. */
	private static String name(Resource file, String folder) {
		try {
			var path = file.getURL().getPath();
			return path.substring(path.lastIndexOf("/" + folder + "/") + 1);
		} catch (IOException e) {
			throw new IllegalStateException("Cannot find " + file.getFilename(), e);
		}
	}
}
