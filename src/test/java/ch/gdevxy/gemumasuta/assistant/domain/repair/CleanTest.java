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
			"« Je croyais\u00A0\u2014\u00A0»|« Je croyais...\u00A0»",
			"Sie sagt: \u201EKomm rein.\u201C|Sie sagt: \"Komm rein.\"",
			"Sie sagt: \u00BBKomm rein.\u00AB Dann nichts.|Sie sagt: \"Komm rein.\" Dann nichts.",
			"« Non », dit-il («oui»).|« Non », dit-il («oui»).",
			"« Non », dit-il, puis « oui ».|« Non », dit-il, puis « oui ».",
			"«\u00A0Non\u00A0» et «\u00A0oui\u00A0»|«\u00A0Non\u00A0» et «\u00A0oui\u00A0»",
			"**Loud** words|Loud words"})
	void dashes_and_markdown_become_something_that_can_be_read(String raw, String clean) {
		assertThat(Clean.text(raw, 100)).isEqualTo(clean);
	}

	@Test
	void spoken_words_lose_the_quotation_marks_around_them() {
		assertThat(Clean.spoken("\"Wanda, Vat 6. Is that the right one?\"", 100)).isEqualTo("Wanda, Vat 6. Is that the right one?");
		assertThat(Clean.spoken("\"No,\" he said. \"Never.\"", 100)).isEqualTo("\"No,\" he said. \"Never.\"");
		assertThat(Clean.spoken("«\u00A0Vous voilà.\u202F»", 100)).isEqualTo("Vous voilà.");
		assertThat(Clean.spoken("\u201EDa seid ihr ja.\u201C", 100)).isEqualTo("Da seid ihr ja.");
		assertThat(Clean.spoken("«\u00A0Non\u00A0», dit-il. «\u00A0Jamais.\u00A0»", 100)).isEqualTo("«\u00A0Non\u00A0», dit-il. «\u00A0Jamais.\u00A0»");
		assertThat(Clean.spoken("He called it \"soup\"", 100)).isEqualTo("He called it \"soup\"");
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
