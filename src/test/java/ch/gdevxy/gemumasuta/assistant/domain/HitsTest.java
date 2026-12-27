package ch.gdevxy.gemumasuta.assistant.domain;

import static ch.gdevxy.gemumasuta.assistant.Passages.passage;
import static org.assertj.core.api.Assertions.assertThat;

import ch.gdevxy.gemumasuta.bookshelf.Bookshelf.Lookup;
import java.util.Collections;
import java.util.List;
import org.junit.jupiter.api.Test;

class HitsTest {

	private static final String QUESTION = "How does whistling work?";

	@Test
	void one_section_with_the_right_name_is_enough() {
		assertThat(Hits.areEnough(new Lookup(List.of(passage(1, "Whistling", "Loud.")), null, false), QUESTION)).isTrue();
		assertThat(Hits.areEnough(new Lookup(List.of(passage(1, "Tea", "No whistling.")), null, false), QUESTION)).isFalse();
		assertThat(Hits.areEnough(new Lookup(Collections.nCopies(3, passage(1, "Tea", "No whistling.")), null, false), QUESTION)).isTrue();
	}

	@Test
	void something_similar_is_not() {
		var whistling = Collections.nCopies(5, passage(1, "Whistling", "Loud."));

		assertThat(Hits.areEnough(new Lookup(List.of(), null, false), QUESTION)).isFalse();
		assertThat(Hits.areEnough(new Lookup(whistling, null, true), QUESTION)).isFalse();
		assertThat(Hits.areEnough(new Lookup(whistling, "whistling", false), QUESTION)).isFalse();
	}
}
