package ch.gdevxy.gemumasuta.assistant.domain.repair;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.Arrays;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;

class CleanTest {

	@ParameterizedTest
	@CsvSource(delimiter = '|', value = {
			"Wait\u2014what?|Wait, what?",
			"It was \u2014 mostly \u2014 fish.|It was, mostly, fish.",
			"\"I thought\u2014\"|\"I thought...\"",
			"I thought \u2014|I thought...",
			"\u2014 Bonsoir.|- Bonsoir.",
			"Nine \u2013 no, ten.|Nine, no, ten.",
			"Pages 3\u20135|Pages 3-5",
			"**Loud** words|Loud words"})
	void dashes_and_markdown_become_something_that_can_be_read(String raw, String clean) {
		assertThat(Clean.text(raw, 100)).isEqualTo(clean);
	}

	@Test
	void too_long_a_text_ends_after_a_whole_sentence() {
		assertThat(Clean.text("One thing. Another thing. A third thing.", 30)).isEqualTo("One thing. Another thing.");
		assertThat(Clean.text("one two three", 9)).isEqualTo("one two");
	}

	@Test
	void missing_and_blank_texts_disappear() {
		assertThat(Clean.text(null, 10)).isEmpty();
		assertThat(Clean.texts(Arrays.asList("a", null, "  ", "b", "c"), 2, 10)).containsExactly("a", "b");
		assertThat(Clean.texts(null, 2, 10)).isEmpty();
	}
}
