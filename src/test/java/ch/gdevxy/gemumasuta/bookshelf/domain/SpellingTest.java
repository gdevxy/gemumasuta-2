package ch.gdevxy.gemumasuta.bookshelf.domain;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.List;
import org.junit.jupiter.api.Test;

class SpellingTest {

	@Test
	void the_closest_word_is_meant() {
		assertThat(Spelling.closest("ketle", List.of("ladle", "kettle", "settle"))).contains("kettle");
	}

	@Test
	void letters_that_changed_places_are_one_error() {
		assertThat(Spelling.errors("kettel", "kettle")).isOne();
	}

	@Test
	void a_word_that_is_too_different_is_not_meant() {
		assertThat(Spelling.closest("tea", List.of("kettle"))).isEmpty();
	}
}
