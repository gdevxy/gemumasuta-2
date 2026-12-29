package ch.gdevxy.gemumasuta.ruleset.adapter.in.web;

import static org.assertj.core.api.Assertions.assertThat;

import ch.gdevxy.gemumasuta.ruleset.CombatProfile;
import ch.gdevxy.gemumasuta.ruleset.CreatureSigns;
import ch.gdevxy.gemumasuta.ruleset.GameKey;
import ch.gdevxy.gemumasuta.ruleset.GameSystem;
import ch.gdevxy.gemumasuta.ruleset.Rulesets;
import ch.gdevxy.gemumasuta.ruleset.adapter.out.resource.RealGames;
import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;
import java.util.stream.Stream;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.MethodSource;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.webmvc.test.autoconfigure.WebMvcTest;
import org.springframework.context.annotation.ComponentScan;
import org.springframework.test.context.ActiveProfiles;
import tools.jackson.databind.json.JsonMapper;

/**
 * Compares every game with what was written down about it, so that nothing changes by accident.
 * After a change that is meant, run it with {@code -Dgames.record=true} and read the difference before you commit it.
 */
@WebMvcTest(controllers = GameController.class, properties = "gemumasuta.games.show-hidden=true")
@ComponentScan("ch.gdevxy.gemumasuta.ruleset")
@ActiveProfiles("test")
class RecordedGamesTest {

	private static final Path RECORDS = Path.of("src/test/resources/recorded-games");

	@Autowired
	private Rulesets rulesets;

	@Autowired
	private JsonMapper json;

	@ParameterizedTest
	@MethodSource("everyGame")
	void a_game_is_what_was_written_down_about_it(String name) throws IOException {
		var key = new GameKey(name);
		var file = RECORDS.resolve(name + ".json");
		if (Boolean.getBoolean("games.record")) {
			Files.createDirectories(RECORDS);
			Files.writeString(file, written(record(key)));
		}

		var recorded = json.readValue(Files.readString(file), Recorded.class);

		assertThat(rulesets.get(key)).isEqualTo(recorded.system());
		assertThat(rulesets.creatureSigns()).contains(recorded.creatureSigns());
		assertThat(recorded.fights()).hasSizeGreaterThan(90).allSatisfy(fight ->
				assertThat(rulesets.combatProfile(key, fight.sheet())).as("%s", fight.sheet()).isEqualTo(fight.profile()));
	}

	static Stream<String> everyGame() {
		return RealGames.all().stream().map(game -> game.system().key().value());
	}

	private Recorded record(GameKey key) {
		var system = rulesets.get(key);
		var signs = rulesets.creatureSigns().get(rulesets.all().indexOf(system));
		return new Recorded(system, signs, ManySheets.of(system).stream().map(sheet -> new Fight(sheet, rulesets.combatProfile(key, sheet))).toList());
	}

	/** One line for each sheet, so that a difference can be read. */
	private String written(Recorded recorded) {
		return "{\n\"system\": %s,\n\"creatureSigns\": %s,\n\"fights\": [\n%s\n]\n}\n".formatted(
				json.writerWithDefaultPrettyPrinter().writeValueAsString(recorded.system()),
				json.writerWithDefaultPrettyPrinter().writeValueAsString(recorded.creatureSigns()),
				recorded.fights().stream().map(json::writeValueAsString).collect(Collectors.joining(",\n")));
	}

	record Recorded(GameSystem system, CreatureSigns creatureSigns, List<Fight> fights) {
	}

	record Fight(Map<String, String> sheet, CombatProfile profile) {
	}
}
