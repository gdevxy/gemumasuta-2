package ch.gdevxy.gemumasuta.bookshelf.domain.layout;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.tuple;

import ch.gdevxy.gemumasuta.bookshelf.PassageKind;
import ch.gdevxy.gemumasuta.bookshelf.domain.layout.PageText.PlacedWord;
import ch.gdevxy.gemumasuta.ruleset.CreatureSigns;
import java.util.List;
import java.util.stream.IntStream;
import org.junit.jupiter.api.Test;

class ComposerTest {

	private static final BookStyle PLAIN = new BookStyle(10, List.of());
	private static final CreatureSigns SIGNS = new CreatureSigns(List.of("Teeth \\d+", "Legs \\d+", "Mood \\w+"), 3);

	@Test
	void a_creature_that_runs_onto_the_next_page_keeps_its_name_there() {
		var composer = composer(List.of());
		composer.read(new Typesetter().title(50, 100, "Biscuit hound").text(50, 120, "Teeth 42", "Legs 4", "Mood hungry").bold(50, 160, "What it does")
				.text(50, 172, "It eats biscuits.").page(1), Typesetter.WIDTH, null, Typesetter.ALONE);

		var next = composer.read(new Typesetter().text(50, 100, "It also eats cake.").bold(50, 140, "What it fears").text(50, 152, "It fears spoons.")
				.title(50, 220, "Tea cosy").text(50, 240, "It has no teeth.").page(2), Typesetter.WIDTH, null, Typesetter.ALONE);

		assertThat(next.passages()).extracting(PagePassage::kind, PagePassage::heading, PagePassage::starts).containsExactly(
				tuple(PassageKind.CREATURE, "Biscuit hound", false), tuple(PassageKind.TEXT, "Tea cosy", true));
		assertThat(next.passages().getFirst().text()).contains("It also eats cake.", "What it fears", "It fears spoons.");
	}

	@Test
	void whoever_goes_on_later_still_knows_the_creature() {
		var composer = composer(List.of());
		var first = composer.read(new Typesetter().title(50, 100, "Biscuit hound").text(50, 120, "Teeth 42", "Legs 4", "Mood hungry").page(1), Typesetter.WIDTH, null, Typesetter.ALONE);

		var next = composer(first.path()).read(new Typesetter().bold(50, 100, "What it does").text(50, 112, "It eats biscuits.").page(2), Typesetter.WIDTH, null, Typesetter.ALONE);

		assertThat(next.passages()).singleElement().returns(PassageKind.CREATURE, PagePassage::kind).returns("Biscuit hound", PagePassage::heading);
	}

	@Test
	void two_columns_are_read_one_after_the_other() {
		var page = new Typesetter();
		for (int line = 0; line < 8; line++) {
			page.text(50, 100 + 12 * line, "left words of the line number " + line).text(320, 100 + 12 * line, "right words of the line number " + line);
		}

		var text = read(page).passages().getFirst().text();

		assertThat(text).containsSubsequence("left words of the line number 0", "left words of the line number 7", "right words of the line number 0", "right words of the line number 7");
	}

	@Test
	void a_title_across_both_columns_divides_what_is_above_from_what_is_below() {
		var page = new Typesetter();
		for (int line = 0; line < 6; line++) {
			page.text(50, 100 + 12 * line, "upper left words of the line").text(320, 100 + 12 * line, "upper right words of the line");
			page.text(50, 300 + 12 * line, "lower left words of the line").text(320, 300 + 12 * line, "lower right words of the line");
		}
		page.title(50, 250, "The kettle and everything that comes after it");

		var passages = read(page).passages();

		assertThat(passages).extracting(PagePassage::heading).containsExactly("", "The kettle and everything that comes after it");
		assertThat(passages.getFirst().text()).contains("upper left", "upper right").doesNotContain("lower");
		assertThat(passages.getLast().text()).containsSubsequence("lower left", "lower right");
	}

	@Test
	void words_divided_at_the_end_of_a_line_are_whole_again_and_keep_both_places() {
		var page = read(new Typesetter().text(50, 100, "The caretaker was umbrel-", "la mending again."));

		assertThat(page.passages().getFirst().text()).isEqualTo("The caretaker was umbrella mending again.");
		assertThat(page.words()).extracting(PlacedWord::text).filteredOn("umbrella"::equals).hasSize(2);
		assertThat(page.words()).filteredOn(word -> word.text().equals("umbrella")).extracting(word -> word.spot().y()).doesNotHaveDuplicates();
	}

	@Test
	void a_word_that_has_a_hyphen_elsewhere_keeps_it() {
		var page = read(new Typesetter().text(50, 100, "Any left-handed ladle is dear. A left-", "handed ladle is dearer."));

		assertThat(page.passages().getFirst().text()).endsWith("A left-handed ladle is dearer.");
	}

	@Test
	void a_passage_knows_the_headings_above_it() {
		var page = new Typesetter().print(50, 100, 24, true, "Kitchens").title(50, 140, "Kettles").text(50, 160, "They whistle.").title(50, 200, "Ladles").text(50, 220, "They do not.");

		assertThat(read(page).passages()).extracting(passage -> passage.path() + passage.heading() + ": " + passage.text())
				.containsExactly("[]Kitchens: ", "[Kitchens]Kettles: They whistle.", "[Kitchens]Ladles: They do not.");
	}

	@Test
	void the_next_page_goes_on_below_the_same_heading() {
		var composer = composer(List.of());
		composer.read(new Typesetter().title(50, 140, "Kettles").text(50, 160, "They whistle and").page(1), Typesetter.WIDTH, null, Typesetter.ALONE);

		var next = composer.read(new Typesetter().text(50, 100, "sing.").page(2), Typesetter.WIDTH, null, Typesetter.ALONE);

		assertThat(next.passages()).singleElement().returns("Kettles", PagePassage::heading).returns(false, PagePassage::starts);
	}

	@Test
	void whoever_goes_on_later_is_told_the_headings() {
		var first = composer(List.of()).read(new Typesetter().title(50, 140, "Kettles").page(1), Typesetter.WIDTH, null, Typesetter.ALONE);

		var next = composer(first.path()).read(new Typesetter().text(50, 100, "They sing.").page(2), Typesetter.WIDTH, null, Typesetter.ALONE);

		assertThat(next.passages().getFirst().heading()).isEqualTo("Kettles");
	}

	@Test
	void a_bold_line_is_a_heading_and_a_bold_beginning_is_not() {
		var page = new Typesetter().bold(50, 100, "Polishing").text(50, 112, "Use a dry cloth.").bold(50, 124, "Rust.").text(80, 124, "Use a wet one and be sorry.");

		var passage = read(page).passages();

		assertThat(passage).singleElement().returns("Polishing", PagePassage::heading);
		assertThat(passage.getFirst().text()).isEqualTo("Use a dry cloth.\nRust. Use a wet one and be sorry.");
	}

	@Test
	void a_table_keeps_its_rows_and_cells() {
		var page = new Typesetter().bold(50, 100, "Kettle").bold(200, 100, "Weight").bold(300, 100, "Price")
				.text(50, 112, "Copper").text(200, 112, "2 lb").text(300, 112, "5 gp")
				.text(50, 124, "Iron").text(200, 124, "4 lb").text(300, 124, "3 gp")
				.text(50, 136, "Glass, with").text(200, 136, "1 lb").text(300, 136, "9 gp")
				.text(50, 148, "a wooden lid");

		var table = read(page).passages().getFirst();

		assertThat(table.kind()).isEqualTo(PassageKind.TABLE);
		assertThat(table.rows().get(0)).containsExactly("Kettle", "Weight", "Price");
		assertThat(table.rows().get(1)).containsExactly("Copper", "2 lb", "5 gp");
		assertThat(table.rows().get(2)).containsExactly("Iron", "4 lb", "3 gp");
		assertThat(table.rows().get(3).getFirst()).startsWith("Glass, with");
	}

	@Test
	void what_follows_a_table_is_not_below_its_caption() {
		var page = new Typesetter().title(50, 80, "Kettles").bold(50, 100, "Kettles and prices");
		for (int row = 0; row < 4; row++) {
			page.text(50, 112 + 12 * row, "Kettle").text(200, 112 + 12 * row, "2 lb");
		}
		page.text(50, 220, "Prices are per kettle and never per cup.");

		var passages = read(page).passages();

		assertThat(passages).filteredOn(passage -> passage.kind() == PassageKind.TABLE).singleElement().returns("Kettles and prices", PagePassage::heading);
		assertThat(passages.getLast()).returns("Kettles", PagePassage::heading).returns(PassageKind.TEXT, PagePassage::kind);
	}

	@Test
	void a_creature_takes_its_smaller_headings_with_it() {
		var page = new Typesetter().title(50, 100, "Biscuit hound").text(50, 120, "Teeth 42", "Legs 4", "Mood hungry").bold(50, 160, "What it does")
				.text(50, 172, "It eats biscuits.").title(50, 220, "Tea cosy").text(50, 240, "It has no teeth.");

		var passages = read(page).passages();

		assertThat(passages).extracting(PagePassage::kind).containsExactly(PassageKind.CREATURE, PassageKind.TEXT);
		assertThat(passages.getFirst().text()).contains("Teeth 42", "What it does", "It eats biscuits.");
	}

	@Test
	void a_creature_with_a_larger_title_than_the_text_around_it_ends_with_the_next_title_there() {
		var composer = composer(List.of());
		var first = composer.read(new Typesetter().print(50, 60, 24, true, "Recipes").print(50, 100, 14, true, "Bake a hound").text(50, 120, "It rises quickly.")
				.title(50, 160, "Biscuit hound").text(50, 180, "Teeth 42", "Legs 4", "Mood hungry").print(50, 260, 14, true, "Brew tea").text(50, 280, "It is wet.").page(1), Typesetter.WIDTH, null, Typesetter.ALONE);

		assertThat(first.passages()).extracting(PagePassage::kind, PagePassage::heading, PagePassage::path).endsWith(
				tuple(PassageKind.CREATURE, "Biscuit hound", List.of("Recipes", "Bake a hound")), tuple(PassageKind.TEXT, "Brew tea", List.of("Recipes")));
	}

	@Test
	void such_a_creature_ends_on_the_next_page_too() {
		var composer = composer(List.of());
		composer.read(new Typesetter().print(50, 60, 24, true, "Recipes").print(50, 100, 14, true, "Bake a hound").text(50, 120, "It rises quickly.")
				.title(50, 160, "Biscuit hound").text(50, 180, "Teeth 42", "Legs 4", "Mood hungry").page(1), Typesetter.WIDTH, null, Typesetter.ALONE);

		var next = composer.read(new Typesetter().print(50, 60, 14, true, "Brew tea").text(50, 80, "It is wet.").page(2), Typesetter.WIDTH, null, Typesetter.ALONE);

		assertThat(next.passages()).singleElement().returns("Brew tea", PagePassage::heading).returns(List.of("Recipes"), PagePassage::path);
	}

	@Test
	void an_index_only_says_where_to_look() {
		var page = new Typesetter();
		IntStream.range(0, 14).forEach(entry -> page.text(50, 100 + 12 * entry, "Kettles and ladles " + (entry + 20)));

		assertThat(read(page).passages()).isNotEmpty().allMatch(PagePassage::listing);
	}

	@Test
	void an_ornamental_letter_belongs_to_its_word() {
		var page = new Typesetter().print(50, 124, 40, false, "O").text(75, 100, "nce the kettle was", "warm, all was", "well.");

		assertThat(read(page).passages().getFirst().text()).startsWith("Once the kettle was");
	}

	@Test
	void letters_that_are_spaced_out_are_one_word() {
		var page = new Typesetter();
		for (int letter = 0; letter < 7; letter++) {
			page.print(50 + 16 * letter, 100, 18, true, "KETTLES".substring(letter, letter + 1));
		}

		assertThat(read(page).passages().getFirst().heading()).isEqualTo("KETTLES");
	}

	@Test
	void places_are_parts_of_the_page() {
		var word = read(new Typesetter().text(300, 400, "Kettle")).words().getFirst();

		assertThat(word.spot().x()).isEqualTo(5000);
		assertThat(word.spot().width()).isEqualTo(500);
		assertThat(word.spot().y()).isBetween(4850, 5000);
	}

	@Test
	void an_empty_page_has_no_text() {
		assertThat(read(new Typesetter()).passages()).isEmpty();
	}

	private static Composer composer(List<Heading> path) {
		return new Composer(PLAIN, List.of(SIGNS), path);
	}

	private static PageText read(Typesetter page) {
		return composer(List.of()).read(page.page(1), Typesetter.WIDTH, null, Typesetter.ALONE);
	}
}
