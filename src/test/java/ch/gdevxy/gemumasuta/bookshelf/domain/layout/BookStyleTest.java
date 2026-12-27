package ch.gdevxy.gemumasuta.bookshelf.domain.layout;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.List;
import java.util.Optional;
import java.util.function.IntFunction;
import java.util.stream.IntStream;
import org.junit.jupiter.api.Test;

class BookStyleTest {

	@Test
	void chapter_names_and_page_numbers_at_the_edge_are_no_text() {
		var style = styleOf(page -> page(page).text(50, 780, "Kitchens").text(500, 780, String.valueOf(page + 4)));

		var text = new Composer(style, List.of(), List.of()).read(page(9).text(50, 780, "Bathrooms").text(500, 780, "13").page(9), Typesetter.WIDTH, null, Typesetter.ALONE);

		assertThat(text.printed()).isEqualTo("13");
		assertThat(text.passages()).singleElement().satisfies(passage -> assertThat(passage.text()).doesNotContain("Bathrooms", "13"));
	}

	@Test
	void a_title_at_the_height_of_chapter_names_is_kept() {
		var style = styleOf(page -> page(page).text(50, 60, "Creatures").text(500, 60, String.valueOf(page + 4)));

		var alone = read(style, page(9).title(50, 60, "Boiler Wight").page(9));
		var beside = read(style, page(9).title(50, 60, "Boiler Wight").text(500, 60, "13").page(9));

		assertThat(alone.passages()).singleElement().satisfies(passage -> assertThat(passage.heading()).isEqualTo("Boiler Wight"));
		assertThat(beside.passages()).singleElement().satisfies(passage -> {
			assertThat(passage.heading()).isEqualTo("Boiler Wight");
			assertThat(passage.text()).doesNotContain("13");
		});
		assertThat(beside.printed()).isEqualTo("13");
	}

	@Test
	void large_titles_that_count_are_titles() {
		IntFunction<Typesetter> chapters = page -> page(page).title(50, 60, "Chapter " + page);
		var style = styleOf(chapters);

		assertThat(read(style, chapters.apply(5).page(5)).passages()).singleElement().satisfies(passage -> assertThat(passage.heading()).isEqualTo("Chapter 5"));
		assertThat(read(style, page(9).title(50, 60, "Boiler Wight").page(9)).passages()).singleElement()
				.satisfies(passage -> assertThat(passage.heading()).isEqualTo("Boiler Wight"));
	}

	@Test
	void small_chapters_that_count_are_no_text() {
		var style = styleOf(page -> page(page).text(50, 60, "Chapter " + (1 + page / 3)));

		assertThat(words(read(style, page(9).text(50, 60, "Chapter 7").page(9)))).doesNotContain("Chapter");
	}

	@Test
	void a_large_name_on_most_pages_and_a_large_page_number_are_no_text() {
		IntFunction<Typesetter> pages = page -> page % 2 == 0 ? page(page).title(50, 60, "Kettles") : page(page).title(500, 60, String.valueOf(page + 4));
		var style = styleOf(pages);

		assertThat(words(read(style, pages.apply(10).page(10)))).doesNotContain("Kettles");
		assertThat(words(read(style, pages.apply(11).page(11)))).doesNotContain("15");
		assertThat(words(read(style, page(10).title(50, 60, "Kettle").page(10)))).contains("Kettle");
	}

	@Test
	void a_chapter_name_that_was_in_no_sample_is_recognised_by_the_pages_beside_it() {
		var style = styleOf(page -> page(page).text(50, 60, "Kitchens"));
		var bathroom = page(20).text(50, 60, "Bathrooms").page(20);
		var composer = new Composer(style, List.of(), List.of());

		assertThat(words(composer.read(bathroom, Typesetter.WIDTH, null, number -> number == 22 ? Optional.of(page(22).text(50, 60, "Bathrooms").page(22)) : Optional.empty())))
				.doesNotContain("Bathrooms");
		assertThat(words(composer.read(bathroom, Typesetter.WIDTH, null, Typesetter.ALONE))).contains("Bathrooms");
	}

	@Test
	void other_pages_are_opened_only_for_a_line_nobody_knows() {
		var style = styleOf(page -> page(page).text(50, 60, "Kitchens").text(500, 780, String.valueOf(page + 4)));

		new Composer(style, List.of(), List.of()).read(page(9).text(50, 60, "Kitchens").text(500, 780, "13").page(9), Typesetter.WIDTH, null, _ -> {
			throw new AssertionError("Not needed");
		});
	}

	private static PageText read(BookStyle style, BookStyle.Sample page) {
		return new Composer(style, List.of(), List.of()).read(page, Typesetter.WIDTH, null, Typesetter.ALONE);
	}

	private static List<String> words(PageText page) {
		return page.words().stream().map(PageText.PlacedWord::text).toList();
	}

	@Test
	void a_page_without_a_number_on_paper_has_none() {
		var style = styleOf(page -> page(page).text(500, 780, String.valueOf(page + 4)));

		assertThat(new Composer(style, List.of(), List.of()).read(page(9).page(9), Typesetter.WIDTH, null, Typesetter.ALONE).printed()).isNull();
	}

	@Test
	void a_number_that_does_not_count_the_pages_is_text() {
		var style = styleOf(page -> page(page).text(50, 780, "Throw 1d6 for tea on table " + page * page));

		assertThat(style.furniture()).allMatch(line -> line.offsets().isEmpty());
	}

	@Test
	void the_number_the_file_gives_wins() {
		var style = styleOf(page -> page(page).text(500, 780, String.valueOf(page + 4)));

		assertThat(new Composer(style, List.of(), List.of()).read(page(9).text(500, 780, "13").page(9), Typesetter.WIDTH, "xiii", Typesetter.ALONE).printed()).isEqualTo("xiii");
	}

	@Test
	void the_usual_size_is_that_of_most_letters() {
		assertThat(styleOf(page -> page(page).title(50, 90, "A title")).bodySize()).isEqualTo(10);
	}

	private static BookStyle styleOf(IntFunction<Typesetter> pages) {
		return BookStyle.of(IntStream.rangeClosed(1, 8).mapToObj(page -> pages.apply(page).page(page)).toList());
	}

	private static Typesetter page(int number) {
		return new Typesetter().text(50, 300 + number, "Something about kettles that is long enough to be text.");
	}
}
