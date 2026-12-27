package ch.gdevxy.gemumasuta.assistant.domain.repair;

import static ch.gdevxy.gemumasuta.assistant.Passages.excerpts;
import static ch.gdevxy.gemumasuta.assistant.Passages.page;
import static ch.gdevxy.gemumasuta.assistant.Passages.passage;
import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatExceptionOfType;

import ch.gdevxy.gemumasuta.assistant.domain.Drafts.BookAnswer;
import ch.gdevxy.gemumasuta.assistant.domain.Drafts.Roll;
import ch.gdevxy.gemumasuta.assistant.domain.Drafts.Said;
import ch.gdevxy.gemumasuta.assistant.domain.Drafts.Table;
import ch.gdevxy.gemumasuta.assistant.domain.Excerpts;
import ch.gdevxy.gemumasuta.assistant.domain.WriterUnavailableException;
import ch.gdevxy.gemumasuta.assistant.domain.answer.Answers;
import java.util.List;
import org.junit.jupiter.api.Test;

class BookRepairTest {

	private static final Excerpts KETTLES = excerpts(
			passage(4, "Whistling", "Roll 2d6 against 9. Everyone within 30 feet hears it. It lasts three rounds."),
			passage(9, "Mending", "Mending a kettle takes 10 minutes. Copper | 5 marks\nIron | 2 marks"),
			passage(9, "Tea", "Tea needs no roll."));

	@Test
	void every_part_names_its_pages_as_places_in_one_list() {
		var answer = repaired(new Answers.BookAnswer("Roll 2d6 against 9.", List.of("b1"), List.of(said("Mend it for 10 minutes.", "b2"), said("Pour the tea.", "b3")),
				List.of(new Answers.Roll("The cook", "2d6", "9", List.of("b1"))), List.of(), List.of(said("No roll for tea.", "b3", "b1"))));

		assertThat(answer).isEqualTo(new BookAnswer("Roll 2d6 against 9.",
				List.of(new Said("Mend it for 10 minutes.", List.of(1)), new Said("Pour the tea.", List.of(1))),
				List.of(new Roll("The cook", "2d6", "9", List.of(0))), null, List.of(new Said("No roll for tea.", List.of(0, 1))), List.of(page(4), page(9))));
	}

	@Test
	void a_number_that_stands_in_no_passage_takes_its_sentence_with_it() {
		var answer = repaired(answer("Roll 2d6 against 9. On a 12 the lid flies off.", "b1"));

		assertThat(answer.answer()).isEqualTo("Roll 2d6 against 9.");
	}

	@Test
	void parts_with_invented_numbers_or_without_a_passage_are_left_out() {
		var answer = repaired(new Answers.BookAnswer("It is loud.", List.of("b1"), List.of(), List.of(new Answers.Roll("You", "3d6", "9", List.of("b1")),
				new Answers.Roll("You", "2d6", "9", List.of("b8"))), List.of(), List.of(said("Within 60 feet.", "b1"), said("Nobody minds."), said("30 feet, for 3 rounds.", "b1"))));

		assertThat(answer.rolls()).isEmpty();
		assertThat(answer.exceptions()).containsExactly(new Said("30 feet, for 3 rounds.", List.of(0)));
	}

	@Test
	void a_way_with_a_hole_in_it_is_not_shown() {
		var answer = repaired(new Answers.BookAnswer("Mend it.", List.of("b2"), List.of(said("Take 10 minutes.", "b2"), said("Pay 7 marks.", "b2")), List.of(), List.of(), List.of()));

		assertThat(answer.answer()).isEqualTo("Mend it.");
		assertThat(answer.steps()).isEmpty();
	}

	@Test
	void the_passage_that_has_the_number_is_named_as_well() {
		var answer = repaired(new Answers.BookAnswer("It takes 10 minutes.", List.of("b1"), List.of(), List.of(), List.of(), List.of()));

		assertThat(answer.pages()).containsExactly(page(4), page(9));
	}

	@Test
	void numbers_of_the_question_may_be_repeated() {
		var raw = answer("Somebody 45 feet away hears nothing.", "b1");

		assertThat(new BookRepair(KETTLES, "Do they hear it at 45 feet?").answer(raw).answer()).isEqualTo("Somebody 45 feet away hears nothing.");
	}

	@Test
	void a_table_keeps_the_rows_that_stand_in_the_book() {
		var table = new Answers.Table(List.of("Kind", "Price"), List.of(row("Copper", "5 marks"), row("Iron", "3 marks"), row("Iron"), row(" ", "")), List.of("b2"));

		var answer = repaired(new Answers.BookAnswer("Copper costs more.", List.of("b2"), List.of(), List.of(), List.of(table), List.of()));

		assertThat(answer.table()).isEqualTo(new Table(List.of("Kind", "Price"), List.of(List.of("Copper", "5 marks"), List.of("Iron", "")), List.of(0)));
	}

	@Test
	void books_that_say_nothing_give_an_empty_answer_with_the_nearest_pages() {
		var answer = repaired(new Answers.BookAnswer(" ", List.of("b1"), List.of(said("Pour the tea.", "b3")), List.of(), List.of(), List.of()));

		assertThat(answer).isEqualTo(BookAnswer.nothing(List.of(page(4), page(9))));
	}

	@Test
	void an_answer_that_no_passage_supports_is_none() {
		assertThatExceptionOfType(WriterUnavailableException.class).isThrownBy(() -> repaired(answer("Everything is allowed.")));
		assertThatExceptionOfType(WriterUnavailableException.class).isThrownBy(() -> repaired(answer("Everything is allowed.", "b7")));
		assertThatExceptionOfType(WriterUnavailableException.class).isThrownBy(() -> repaired(answer("Roll 17.", "b1")));
	}

	private static BookAnswer repaired(Answers.BookAnswer raw) {
		return new BookRepair(KETTLES, "What is whistling?").answer(raw);
	}

	private static Answers.BookAnswer answer(String text, String... from) {
		return new Answers.BookAnswer(text, List.of(from), List.of(), List.of(), List.of(), List.of());
	}

	private static Answers.Said said(String text, String... from) {
		return new Answers.Said(text, List.of(from));
	}

	private static Answers.Row row(String... cells) {
		return new Answers.Row(List.of(cells));
	}
}
