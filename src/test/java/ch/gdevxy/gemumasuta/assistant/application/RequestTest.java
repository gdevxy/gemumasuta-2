package ch.gdevxy.gemumasuta.assistant.application;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import ch.gdevxy.gemumasuta.assistant.domain.Drafts.Answer;
import ch.gdevxy.gemumasuta.shared.InvalidInputException;
import java.util.Collections;
import java.util.List;
import org.junit.jupiter.api.Test;

class RequestTest {

	@Test
	void at_most_a_thousand_characters_fit_into_what_happened_at_the_table() {
		assertThat(Request.atTheTable("x".repeat(1_000), "Say something")).hasSize(1_000);
		assertThatThrownBy(() -> Request.atTheTable("x".repeat(1_001), "Say something")).isInstanceOf(InvalidInputException.class)
				.hasMessageContaining("1000");
	}

	@Test
	void answers_are_few_and_short_and_the_blank_ones_do_not_matter() {
		assertThat(Request.answers(List.of(new Answer("Why?", " "), new Answer("Who?", "Ada")))).containsExactly(new Answer("Who?", "Ada"));
		assertThatThrownBy(() -> Request.answers(Collections.nCopies(11, new Answer("Why?", "")))).isInstanceOf(InvalidInputException.class);
		assertThatThrownBy(() -> Request.answers(List.of(new Answer("x".repeat(501), "Ada")))).isInstanceOf(InvalidInputException.class);
		assertThatThrownBy(() -> Request.answers(List.of(new Answer("Why?", "x".repeat(1_001))))).isInstanceOf(InvalidInputException.class);
	}

	@Test
	void moves_are_few_and_short() {
		assertThat(Request.moves(List.of("He resigns.", " "))).containsExactly("He resigns.");
		assertThatThrownBy(() -> Request.moves(Collections.nCopies(21, "It snows."))).isInstanceOf(InvalidInputException.class);
		assertThatThrownBy(() -> Request.moves(List.of("x".repeat(2_001)))).isInstanceOf(InvalidInputException.class);
	}
}
