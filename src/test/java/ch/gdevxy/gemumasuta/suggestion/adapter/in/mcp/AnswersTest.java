package ch.gdevxy.gemumasuta.suggestion.adapter.in.mcp;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

import ch.gdevxy.gemumasuta.ruleset.Rulesets;
import ch.gdevxy.gemumasuta.ruleset.adapter.out.resource.RealGames;
import ch.gdevxy.gemumasuta.script.Mood;
import com.jayway.jsonpath.JsonPath;
import java.util.Arrays;
import java.util.List;
import org.junit.jupiter.api.Test;
import tools.jackson.databind.json.JsonMapper;

class AnswersTest {

	private final Rulesets rulesets = mock();
	private final JsonMapper json = new JsonMapper();

	@Test
	void a_tool_names_only_places_of_games_that_are_spoken_of() {
		when(rulesets.all()).thenReturn(List.of(RealGames.madeUp().getFirst().system()));

		assertThat(moodsFor(Suggested.Scene.class)).containsExactly("INTERIOR");
		assertThat(moodsFor(Changed.Scene.class)).containsExactly("INTERIOR");
	}

	@Test
	void every_place_is_named_when_every_game_is_spoken_of() {
		when(rulesets.all()).thenReturn(RealGames.all().stream().map(game -> game.system()).toList());

		assertThat(moodsFor(Suggested.Scene.class)).containsExactlyInAnyOrderElementsOf(Arrays.stream(Mood.values()).map(Mood::name).toList());
	}

	private List<String> moodsFor(Class<?> input) {
		var tool = new Answers(json, new Games(rulesets)).reading("a_tool", "A tool", "It does nothing", input, (_, _) -> "").tool();
		return JsonPath.read(json.writeValueAsString(tool.inputSchema()), "$.properties.mood.enum");
	}
}
