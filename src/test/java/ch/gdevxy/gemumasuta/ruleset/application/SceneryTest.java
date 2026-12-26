package ch.gdevxy.gemumasuta.ruleset.application;

import static org.assertj.core.api.Assertions.assertThat;

import ch.gdevxy.gemumasuta.script.Ground;
import ch.gdevxy.gemumasuta.script.Mood;
import ch.gdevxy.gemumasuta.script.Thing;
import java.util.stream.Stream;
import org.junit.jupiter.api.Test;

class SceneryTest {

	@Test
	void every_game_is_made_of_what_the_script_knows() {
		assertThat(new SupportedGames().all()).isNotEmpty().allSatisfy(game -> {
			var scenery = game.battlefield().scenery();
			assertThat(names(Mood.values())).containsAll(scenery.moods());
			assertThat(names(Ground.values())).containsAll(scenery.grounds());
			assertThat(names(Thing.values())).containsAll(scenery.things());
		});
	}

	private static Stream<String> names(Enum<?>[] values) {
		return Stream.of(values).map(Enum::name);
	}
}
