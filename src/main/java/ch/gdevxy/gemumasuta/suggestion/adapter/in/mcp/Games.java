package ch.gdevxy.gemumasuta.suggestion.adapter.in.mcp;

import ch.gdevxy.gemumasuta.ruleset.GameSystem;
import ch.gdevxy.gemumasuta.ruleset.Rulesets;
import ch.gdevxy.gemumasuta.shared.InvalidInputException;
import java.util.List;
import java.util.Set;
import java.util.stream.Collectors;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;

@Component
@RequiredArgsConstructor
class Games {

	private final Rulesets rulesets;

	GameSystem called(String key) {
		return rulesets.all().stream().filter(game -> game.key().value().equals(key)).findFirst()
				.orElseThrow(() -> new InvalidInputException("There is no game \"%s\". Use one of: %s".formatted(key, keys())));
	}

	List<GameSystem> offered() {
		return rulesets.offered();
	}

	/** The places of every game that is spoken of. The others would give away that there are games nobody has heard of. */
	Set<String> moods() {
		return rulesets.all().stream().flatMap(game -> game.battlefield().scenery().moods().stream()).collect(Collectors.toSet());
	}

	private String keys() {
		return offered().stream().map(game -> game.key().value()).collect(Collectors.joining(", "));
	}
}
