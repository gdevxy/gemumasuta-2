package ch.gdevxy.gemumasuta.assistant.domain;

import static ch.gdevxy.gemumasuta.assistant.Passages.excerpts;
import static ch.gdevxy.gemumasuta.assistant.Passages.passage;
import static org.assertj.core.api.Assertions.assertThat;

import ch.gdevxy.gemumasuta.assistant.domain.Excerpts.Excerpt;
import java.util.List;
import org.junit.jupiter.api.Test;

class ExcerptsTest {

	@Test
	void every_passage_gets_a_handle_and_none_comes_twice() {
		var lid = passage(1, "Lid", "It closes.");

		var excerpts = excerpts(lid, passage(2, "Spout", "It pours."), lid, passage(3, "Empty", " "));

		assertThat(excerpts.all()).extracting(Excerpt::handle).containsExactly("b1", "b2");
		assertThat(excerpts.at(List.of("[B2]", "b9"))).extracting(Excerpt::heading).containsExactly("Spout");
		assertThat(excerpts.at(null)).isEmpty();
	}

	@Test
	void never_more_than_six_thousand_words_travel() {
		var long_ = "word ".repeat(4_000);

		var excerpts = Excerpts.of(List.of(passage(1, "A", long_), passage(2, "B", long_), passage(3, "C", long_)), 100_000);

		assertThat(excerpts.all()).hasSize(2);
		assertThat(excerpts.all().stream().mapToInt(excerpt -> excerpt.text().split("\\s+").length).sum()).isEqualTo(6_000);
	}

	@Test
	void words_stand_in_a_passage_only_as_a_whole() {
		var kettle = excerpts(passage(1, "Copper Kettle", "Costs 5 marks, lid included.")).all().getFirst();

		assertThat(kettle.says("copper  KETTLE")).isTrue();
		assertThat(kettle.says("marks lid")).isTrue();
		assertThat(kettle.says("copper kettles")).isFalse();
		assertThat(kettle.says("5")).isFalse();
		assertThat(kettle.says(" - ")).isFalse();
	}

	@Test
	void a_thing_is_found_in_another_passage_than_the_one_that_was_named() {
		var excerpts = excerpts(passage(1, "Lid", "It closes."), passage(2, "Spout", "It pours."));

		assertThat(excerpts.saying("spout", "b1")).map(Excerpt::handle).contains("b2");
		assertThat(excerpts.saying("handle", "b1")).isEmpty();
	}
}
