package ch.gdevxy.gemumasuta.assistant.application;

import static ch.gdevxy.gemumasuta.assistant.Passages.passage;
import static org.assertj.core.api.Assertions.assertThat;

import ch.gdevxy.gemumasuta.bookshelf.PassageView;
import java.util.List;
import org.junit.jupiter.api.Test;

class ConsultationTest {

	@Test
	void a_long_text_is_looked_up_in_parts() {
		assertThat(Consultation.parts("a cook")).containsExactly("a cook");
		assertThat(Consultation.parts("word ".repeat(12) + "kettle")).endsWith("kettle").hasSize(2);
		assertThat(Consultation.parts("word ".repeat(5_000))).hasSize(4);
		assertThat(Consultation.parts(" ")).allMatch(String::isBlank);
	}

	@Test
	void the_best_of_every_search_comes_before_the_second_of_any() {
		var found = Consultation.inTurns(List.of(List.of(passage(1, "A1", "x"), passage(1, "A2", "x")), List.of(), List.of(passage(1, "B1", "x"))));

		assertThat(found).extracting(PassageView::heading).containsExactly("A1", "B1", "A2");
		assertThat(Consultation.inTurns(List.of())).isEmpty();
	}
}
