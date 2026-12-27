package ch.gdevxy.gemumasuta.bookshelf.domain;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;

class QuestionTest {

	@ParameterizedTest
	@ValueSource(strings = {"price of a kettle", "how much is a kettle", "kettle cost", "what is a kettle worth", "Was kostet ein kettle", "Preis kettle", "combien co\u00FBte un kettle",
			"quanto costa un kettle", "cu\u00E1nto cuesta un kettle", "quanto custa um kettle", "hoeveel kost een kettle"})
	void whoever_asks_for_a_price_means_the_thing(String text) {
		assertThat(Question.of(text).priced().orElseThrow().words()).contains("kettle").doesNotContain("price", "much", "cost", "worth", "kostet", "Preis", "co\u00FBte", "costa", "cuesta", "custa", "kost");
	}

	@Test
	void only_a_thing_has_a_price() {
		assertThat(Question.of("kettle").priced()).isEmpty();
		assertThat(Question.of("price").priced()).isEmpty();
	}

	@Test
	void the_last_word_may_still_be_typed() {
		assertThat(Question.of("wet ket")).returns(true, Question::open);
		assertThat(Question.of("wet kettle ")).returns(false, Question::open);
	}

	@Test
	void signs_around_words_do_not_count() {
		assertThat(Question.of("what's a \"two-handed\" ladle?").words()).containsExactly("what's", "a", "two-handed", "ladle");
	}

	@Test
	void one_letter_is_no_question_yet() {
		assertThat(Question.of(" k").isEmpty()).isTrue();
		assertThat(Question.of(null).isEmpty()).isTrue();
		assertThat(Question.of("':*&|!()").isEmpty()).isTrue();
	}

	@Test
	void words_that_only_ask_do_not_count_beside_others() {
		assertThat(Question.of("How does whistling work?").words()).containsExactly("How", "does", "whistling");
		assertThat(Question.of("Wie funktioniert Pfeifen").words()).containsExactly("Wie", "Pfeifen");
		assertThat(Question.of("work").words()).containsExactly("work");
	}

	@Test
	void a_very_long_question_is_cut() {
		assertThat(Question.of("kettle ".repeat(1000)).words()).hasSize(16);
	}
}
