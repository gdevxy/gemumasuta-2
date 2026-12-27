package ch.gdevxy.gemumasuta.bookshelf.adapter.out.persistence;

import static org.assertj.core.api.Assertions.assertThat;

import ch.gdevxy.gemumasuta.bookshelf.domain.BookText.Piece;
import java.util.List;
import java.util.stream.Collectors;
import org.junit.jupiter.api.Test;

class ExcerptTest {

	private static final String LONG = "The caretaker walks around the house and looks at every door, because nobody else does it and he likes the quiet of the evening. ";

	@Test
	void it_begins_at_the_sentence_that_was_found() {
		assertThat(shown(LONG + LONG + "Then the [kettle] boils. " + LONG)).startsWith("Then the kettle boils. The caretaker");
	}

	@Test
	void it_begins_where_most_of_the_words_are_near() {
		assertThat(shown("A [kettle] is round. " + LONG + LONG + "Every [kettle] has a [lid]. " + LONG)).startsWith("Every kettle has a lid.");
	}

	@Test
	void it_begins_at_the_row_of_a_table() {
		assertThat(shown("Spoon | 1 | made of wood\n".repeat(20) + "[Kettle] | 9\nLadle | 2")).isEqualTo("Kettle | 9 Ladle | 2");
	}

	@Test
	void bare_heads_of_columns_are_left_out() {
		assertThat(shown("LEGS LID | LEGS LID\nThe [kettle] stands on 3 legs.")).isEqualTo("The kettle stands on 3 legs.");
	}

	@Test
	void a_short_text_is_shown_whole() {
		assertThat(shown("Nobody knows. The [kettle] boils.")).isEqualTo("Nobody knows. The kettle boils.");
	}

	@Test
	void a_sentence_without_end_is_cut_shortly_before_the_words() {
		assertThat(shown("and so on ".repeat(40) + "the [kettle] boils")).endsWith("the kettle boils").hasSizeLessThan(80);
	}

	@Test
	void the_words_found_stand_out() {
		assertThat(excerpt("The [kettle] boils.")).containsExactly(new Piece("The ", false), new Piece("kettle", true), new Piece(" boils.", false));
	}

	private static List<Piece> excerpt(String text) {
		return Excerpt.of(text.replace('[', Excerpt.HIT_BEGINS).replace(']', Excerpt.HIT_ENDS));
	}

	private static String shown(String text) {
		return excerpt(text).stream().map(Piece::text).collect(Collectors.joining());
	}
}
