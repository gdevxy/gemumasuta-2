package ch.gdevxy.gemumasuta.samples;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.List;
import org.junit.jupiter.api.Test;
import org.springframework.core.io.ClassPathResource;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

/** What a reader of this story stumbles over: things in two places, and words that are only true on some evenings. */
class VisitorsBookTest {

	private static final int STILLED_BY_BOTTLES = 2;

	private final JsonNode story = new JsonMapper().readTree(new ClassPathResource("samples/visitors-book.json").getContentAsByteArray());

	VisitorsBookTest() throws java.io.IOException {
	}

	@Test
	void the_man_downstairs_can_live_on_bottles() {
		assertThat(person("lisle").at("/sheet/bloodPotency").asInt()).isLessThanOrEqualTo(STILLED_BY_BOTTLES);
	}

	@Test
	void the_porter_has_with_him_only_what_is_nowhere_else() {
		assertThat(person("pask").get("gear").asString()).contains("book", "folding chair").doesNotContain("flask", "key", "coat");
		assertThat(person("pask").get("never").asString()).contains("tomb").doesNotContain("coat");
	}

	@Test
	void an_ending_tells_nothing_that_may_not_have_happened() {
		var endings = story.findValues("endings").stream().flatMap(JsonNode::valueStream).map(ending -> ending.get("text").asString()).toList();
		assertThat(endings).isNotEmpty().allSatisfy(ending -> assertThat(ending).doesNotContain(List.of("rug", "old man", "on his chair")));
	}

	private JsonNode person(String id) {
		return story.findValues("people").stream().flatMap(JsonNode::valueStream).filter(person -> person.isObject() && person.get("id").asString().equals(id))
				.findFirst().orElseThrow();
	}
}
