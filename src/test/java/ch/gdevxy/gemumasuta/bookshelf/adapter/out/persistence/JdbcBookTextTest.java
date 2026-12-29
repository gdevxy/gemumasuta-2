package ch.gdevxy.gemumasuta.bookshelf.adapter.out.persistence;

import static ch.gdevxy.gemumasuta.bookshelf.adapter.out.persistence.Library.goingOn;
import static ch.gdevxy.gemumasuta.bookshelf.adapter.out.persistence.Library.listing;
import static ch.gdevxy.gemumasuta.bookshelf.adapter.out.persistence.Library.table;
import static ch.gdevxy.gemumasuta.bookshelf.adapter.out.persistence.Library.text;
import static ch.gdevxy.gemumasuta.bookshelf.adapter.out.persistence.Library.under;
import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatExceptionOfType;

import ch.gdevxy.gemumasuta.bookshelf.Bookshelf;
import ch.gdevxy.gemumasuta.bookshelf.Bookshelf.Place;
import ch.gdevxy.gemumasuta.bookshelf.PageRef;
import ch.gdevxy.gemumasuta.bookshelf.PassageView;
import ch.gdevxy.gemumasuta.bookshelf.application.LookUp;
import ch.gdevxy.gemumasuta.bookshelf.domain.BookText.Hit;
import ch.gdevxy.gemumasuta.bookshelf.domain.BookText.Piece;
import ch.gdevxy.gemumasuta.ruleset.GameKey;
import ch.gdevxy.gemumasuta.ruleset.GameKeys;
import ch.gdevxy.gemumasuta.shared.GmId;
import ch.gdevxy.gemumasuta.shared.Language;
import ch.gdevxy.gemumasuta.shared.NotFoundException;
import java.util.Collections;
import java.util.List;
import java.util.UUID;
import java.util.stream.Stream;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;

@QuietBookshelfTest
class JdbcBookTextTest {

	private static final GameKey GAME = GameKeys.FIFTH_EDITION;

	@Autowired
	LookUp lookUp;
	@Autowired
	Bookshelf bookshelf;
	@Autowired
	Library library;

	private GmId gm;
	private GmId stranger;
	private UUID book;

	@BeforeEach
	void a_book_about_kettles() {
		library.clear();
		gm = new GmId(UUID.randomUUID());
		stranger = new GmId(UUID.randomUUID());
		book = library.read(gm, Language.ENGLISH, "Kettles",
				List.of(listing("Index", "Whistling 4, Whistling 5, Whistling loudly 6, Mending 7")),
				List.of(text("Mending", "Whistling, whistling, whistling: a kettle that keeps whistling is not broken, so whistling needs no mending.")),
				List.of(text("Loud whistling in the morning", "Nobody likes it.")),
				List.of(text("Whistling", "The sound of a kettle when the water boils. Its lid goes up and the caretaker comes.")),
				List.of(goingOn("Whistling", "It ends when somebody takes the kettle away.")),
				List.of(text("Café crème", "Is no tea. A Will is what the caretaker left behind.")));
	}

	@Test
	void whoever_asks_for_a_price_gets_the_list_that_has_one_for_it() {
		library.read(gm, Language.ENGLISH, "Prices", List.of(
				text("Price of a Samovar", "The price of a samovar, says the price list, is a price like any other price."),
				table("Magic", List.of("Thing", "Glows"), List.of("Samovar", "often")),
				table("Wares", List.of("Ware", "Cost", "Ware", "Cost"), List.of("Spoon", "1", "Samovar, small", "90"))));

		for (var question : List.of("price of a samovar", "how much is a samovar?", "samovar cost", "what are samovars worth", "price of a samovr")) {
			assertThat(headings(question)).as(question).startsWith("Wares");
		}
	}

	@Test
	void a_price_is_found_in_the_language_of_the_book() {
		library.read(gm, Language.GERMAN, "Waren", List.of(text("Teekanne", "Eine Teekanne ist rund."), table("Waren", List.of("Ware", "Preis"), List.of("Teekanne", "3"))));
		library.read(gm, Language.FRENCH, "Objets", List.of(text("Th\u00E9i\u00E8re", "Une th\u00E9i\u00E8re est ronde."), table("Objets", List.of("Objet", "Co\u00FBt"), List.of("Th\u00E9i\u00E8re", "3"))));

		assertThat(headings("Was kostet eine Teekanne")).startsWith("Waren");
		assertThat(headings("combien co\u00FBte une th\u00E9i\u00E8re")).startsWith("Objets");
	}

	@Test
	void what_is_in_no_price_list_is_looked_for_as_it_was_asked() {
		library.read(gm, Language.ENGLISH, "Moving", List.of(text("Strolling", "A stroll is slow."), text("Mud", "Strolling through mud costs one more biscuit.")));

		assertThat(headings("strolling cost")).containsExactly("Mud");
	}

	@Test
	void a_row_that_begins_with_a_sentence_is_not_about_its_first_word() {
		library.read(gm, Language.ENGLISH, "Signs", List.of(
				table("Signs", List.of("Sign", "Kind"), List.of("Humming, and whoever hears it for an hour must leave the kitchen", "K")),
				text("Cellar", "Somebody is humming there."), table("Sounds", List.of("Sound", "Kind"), List.of("Humming (soft)", "K"))));

		assertThat(headings("humming")).containsExactly("Sounds", "Cellar", "Signs");
	}

	@Test
	void a_few_letters_that_go_on_from_the_page_before_are_no_result() {
		library.read(gm, Language.ENGLISH, "Brews", List.of(goingOn("Brews", "(sublime)"), text("Sublime", "Hot."), goingOn("Brews", "A sublime brew is stirred for an hour.")));

		assertThat(headings("sublime")).containsExactly("Sublime", "Brews");
	}

	@Test
	@SuppressWarnings("unchecked")
	void the_best_of_very_many_mentions_is_found() {
		var mentions = Collections.nCopies(40, text("Morning", "Teatime, teatime, teatime."));
		var section = List.of(text("Teatime", "When the bell rings, everybody sits down, and nobody speaks before the first cup is empty and the second is poured."));
		library.read(gm, Language.ENGLISH, "Tea", Stream.concat(Collections.nCopies(100, mentions).stream(), Stream.of(section)).toArray(List[]::new));

		assertThat(headings("teatime")).startsWith("Teatime");
	}

	@Test
	void the_section_about_something_comes_before_those_that_mention_it() {
		assertThat(headings("whistling")).startsWith("Whistling").endsWith("Index");
		assertThat(pages("whistling").getFirst()).isEqualTo(4);
		assertThat(pages("whistling").indexOf(3)).isLessThan(pages("whistling").indexOf(2));
	}

	@Test
	void what_stands_in_brackets_behind_a_heading_does_not_hide_that_it_was_asked_for() {
		library.read(gm, Language.ENGLISH, "States", List.of(
				text("Steaming", "Steamed, steamed, steamed again: a kettle that is steamed every day keeps its shine."),
				text("Steamed Hook (2 GP)", "Hangs above the steam."),
				text("Steamed [Condition]", "A cloth in this state is warm. It dries within the hour.")));

		assertThat(headings("steamed").getFirst()).isEqualTo("Steamed [Condition]");
		assertThat(headings("steamed condition").getFirst()).isEqualTo("Steamed [Condition]");
	}

	@Test
	void a_heading_made_of_asked_words_alone_comes_before_one_that_is_about_something_else() {
		library.read(gm, Language.ENGLISH, "Dangers", List.of(
				under("Boiling Over", "Damage and repair", "Whoever boils too much loses the lid."),
				text("Boiling [Hazard]", "Whoever touches it while it bubbles, or stands too near to it for longer than a moment, takes some damage.")));

		assertThat(headings("boiling damage")).containsExactly("Boiling [Hazard]", "Boiling Over");
	}

	@Test
	void a_whole_word_comes_before_a_longer_one_that_begins_like_it() {
		library.read(gm, Language.ENGLISH, "People", List.of(
				text("Bubbler", "Bubbles, bubbling, bubble: a bubbler bubbles."),
				text("Bubbling", "What water does shortly before it is ready, and what everybody at the table is waiting for by then.")));

		assertThat(headings("bubble")).containsExactly("Bubbling", "Bubbler");
	}

	@Test
	void a_heading_with_nothing_below_it_comes_after_what_it_leads_to() {
		library.read(gm, Language.ENGLISH, "Creatures", List.of(text("Samovars", ""), under("Samovar Chief", "Samovars", "It is loud and has a crown."),
				text("Ladle", "Is afraid of every samovar.")));

		assertThat(headings("samovar")).containsExactly("Samovar Chief", "Samovars", "Ladle");
	}

	@Test
	void a_table_with_a_row_for_it_comes_before_text_that_mentions_it() {
		library.read(gm, Language.ENGLISH, "Prices", List.of(text("Caretaker", "Carries a samovar, polishes the samovar and talks to his samovar.")),
				List.of(table("Prices", List.of("Thing", "Price"), List.of("Spoon", "1"), List.of("Samovar", "90"))));

		assertThat(headings("samovar")).containsExactly("Prices", "Caretaker");
	}

	@Test
	void a_question_in_a_sentence_finds_the_section_too() {
		assertThat(pages("How does whistling work?").getFirst()).isEqualTo(4);
	}

	@Test
	void other_endings_of_a_word_are_found() {
		assertThat(pages("whistles").getFirst()).isEqualTo(4);
	}

	@Test
	void a_word_is_found_while_it_is_typed() {
		assertThat(pages("whi").getFirst()).isEqualTo(4);
		assertThat(pages("whistli").getFirst()).isEqualTo(4);
		assertThat(pages("kettle whistli")).contains(2, 4);
	}

	@Test
	void accents_do_not_matter() {
		assertThat(pages("cafe creme")).containsExactly(6);
		assertThat(pages("CAFÉ")).containsExactly(6);
	}

	@Test
	void small_words_count_only_alone() {
		assertThat(pages("the sound of the kettle").getFirst()).isEqualTo(4);
		assertThat(pages("will ")).containsExactly(6);
	}

	@Test
	void a_typing_error_is_understood_and_said() {
		var found = lookUp.search(gm, GAME, "wistling kettel", null, 20);

		assertThat(found.meant()).isEqualTo("whistling kettle");
		assertThat(found.passages()).isNotEmpty();
		assertThat(lookUp.search(gm, GAME, "whistling", null, 20).meant()).isNull();
	}

	@Test
	void what_is_nowhere_is_not_found() {
		assertThat(lookUp.search(gm, GAME, "xylophone", null, 20).passages()).isEmpty();
	}

	@Test
	void when_no_passage_has_all_words_those_with_the_most_come_first() {
		assertThat(pages("boiling lid zeppelin").getFirst()).isEqualTo(4);
	}

	@Test
	void a_word_that_is_nowhere_does_not_hide_the_others() {
		var found = bookshelf.search(gm, GAME, "whistling xylophone", 10);

		assertThat(found.meant()).isEqualTo("whistling");
		assertThat(found.loose()).isFalse();
		assertThat(found.passages().getFirst().heading()).isEqualTo("Whistling");
	}

	@Test
	void words_that_never_stand_together_are_found_loosely() {
		var found = bookshelf.search(gm, GAME, "mending crème", 10);

		assertThat(found.loose()).isTrue();
		assertThat(found.passages()).extracting(PassageView::heading).contains("Mending", "Café crème");
	}

	@Test
	void whoever_writes_finds_what_mentions_any_of_the_words() {
		assertThat(bookshelf.mentions(gm, GAME, "The caretaker takes his crème and an umbrella", 10)).extracting(PassageView::heading)
				.contains("Whistling", "Café crème").doesNotContain("Loud whistling in the morning");
		assertThat(bookshelf.mentions(gm, GAME, "umbrella", 10)).isEmpty();
		assertThat(bookshelf.mentions(gm, GAME, "  ", 10)).isEmpty();
		assertThat(bookshelf.mentions(stranger, GAME, "caretaker", 10)).isEmpty();
	}

	@Test
	void pages_are_read_one_after_the_other_by_their_owner() {
		assertThat(bookshelf.pages(gm, GAME, book, 4, 5)).extracting(page -> page.at().page()).containsExactly(4, 5);
		assertThat(bookshelf.pages(gm, GAME, book, 6, 7)).extracting(page -> page.at().page()).containsExactly(6);
		assertThatExceptionOfType(NotFoundException.class).isThrownBy(() -> bookshelf.pages(stranger, GAME, book, 4, 5));
	}

	@Test
	void signs_that_mean_something_to_the_database_are_only_words() {
		for (var question : List.of("whistling & | ! ( ) :* <->", "'; DROP TABLE", "whistling\\", "a:b:c", "%_", "o'clock kettle's", "\u0000kettle", "🫖 kettle", "5'")) {
			assertThat(lookUp.search(gm, GAME, question, null, 20)).isNotNull();
		}
		assertThat(pages("whistling & ! (").getFirst()).isEqualTo(4);
	}

	@Test
	void the_words_found_stand_out() {
		var words = lookUp.search(gm, GAME, "boil", null, 20).passages().getFirst().words();

		assertThat(words).filteredOn(Piece::hit).extracting(Piece::text).containsExactly("boils");
		assertThat(String.join("", words.stream().map(Piece::text).toList())).startsWith("The sound of a kettle");
	}

	@Test
	void books_in_other_languages_have_their_own_endings() {
		library.read(gm, Language.GERMAN, "Kessel", List.of(text("Kessel", "Die Teekannen pfeifen, und die Kessel auch.")));

		assertThat(headings("Teekanne")).containsExactly("Kessel");
		assertThat(headings("kettles")).contains("Whistling");
	}

	@Test
	void a_book_in_a_language_nobody_knows_is_found_as_written() {
		library.read(gm, null, "Samovar", List.of(text("Samovar", "Zzyzx makes tea.")));

		assertThat(headings("zzyzx")).containsExactly("Samovar");
	}

	@Test
	void one_book_can_be_searched_alone() {
		var other = library.read(gm, Language.ENGLISH, "More kettles", List.of(text("Whistling", "Again.")));

		assertThat(lookUp.search(gm, GAME, "whistling", other, 20).passages()).extracting(Hit::at).extracting(PageRef::bookId).containsOnly(other);
	}

	@Test
	void others_find_what_they_need_to_read_on() {
		var found = bookshelf.search(gm, GAME, "whistling", 3);

		assertThat(found.passages()).hasSize(3).first().returns("Whistling", PassageView::heading);
		assertThat(found.passages().getFirst().text()).contains("caretaker comes");
		var ids = found.passages().stream().map(PassageView::id).toList();
		assertThat(bookshelf.passages(gm, GAME, ids)).extracting(PassageView::id).isEqualTo(ids);
		assertThat(bookshelf.page(gm, GAME, book, 4).passages()).hasSize(1);
		assertThat(bookshelf.find(gm, List.of(new Place(book, 6), new Place(book, 1), new Place(book, 99)))).extracting(PageRef::page).containsExactly(6, 1);
	}

	@Test
	void a_stranger_finds_nothing() {
		var ids = bookshelf.search(gm, GAME, "whistling", 3).passages().stream().map(PassageView::id).toList();

		assertThat(bookshelf.books(stranger, GAME)).isEmpty();
		assertThat(bookshelf.search(stranger, GAME, "whistling", 3).passages()).isEmpty();
		assertThat(bookshelf.passages(stranger, GAME, ids)).isEmpty();
		assertThat(bookshelf.find(stranger, List.of(new Place(book, 1)))).isEmpty();
		assertThatExceptionOfType(NotFoundException.class).isThrownBy(() -> bookshelf.page(stranger, GAME, book, 1));
		assertThatExceptionOfType(NotFoundException.class).isThrownBy(() -> lookUp.marks(stranger, book, 1, "whistling"));
	}

	@Test
	void what_is_in_a_book_of_another_game_is_not_there() {
		var ids = bookshelf.search(gm, GAME, "whistling", 3).passages().stream().map(PassageView::id).toList();

		assertThat(bookshelf.passages(gm, GameKeys.DRAW_STEEL, ids)).isEmpty();
		assertThatExceptionOfType(NotFoundException.class).isThrownBy(() -> bookshelf.page(gm, GameKeys.DRAW_STEEL, book, 1));
	}

	@Test
	void two_owners_of_a_file_each_find_their_own_book() {
		var file = library.file(1);
		var mine = library.book(gm, file, "Mine");
		var theirs = library.book(stranger, file, "Theirs");

		assertThat(bookshelf.find(gm, List.of(new Place(mine, 1), new Place(theirs, 1)))).extracting(PageRef::book).containsExactly("Mine");
	}

	private List<String> headings(String words) {
		return lookUp.search(gm, GAME, words, null, 20).passages().stream().map(Hit::heading).toList();
	}

	private List<Integer> pages(String words) {
		return lookUp.search(gm, GAME, words, null, 20).passages().stream().map(hit -> hit.at().page()).toList();
	}
}
