package ch.gdevxy.gemumasuta.bookshelf.adapter.in.web;

import static ch.gdevxy.gemumasuta.bookshelf.Reader.read;
import static ch.gdevxy.gemumasuta.bookshelf.Reader.somebody;
import static org.assertj.core.api.Assertions.assertThat;

import ch.gdevxy.gemumasuta.bookshelf.BookPress;
import ch.gdevxy.gemumasuta.bookshelf.BookshelfTest;
import ch.gdevxy.gemumasuta.bookshelf.Reader;
import java.io.ByteArrayInputStream;
import java.util.Arrays;
import java.util.List;
import java.util.UUID;
import javax.imageio.ImageIO;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpMethod;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.assertj.MvcTestResult;

@BookshelfTest
class BookApiTest {

	@Autowired
	Reader reader;

	private String gm;
	private String stranger;
	private byte[] file;
	private String book;

	@BeforeEach
	void one_book() {
		gm = somebody();
		stranger = somebody();
		file = new BookPress()
				.page("Brewing", "Tea is made of leaves, water and patience, in this order, and the caretaker knows it.").number("5").bookmark("All about tea")
				.page("Whistling", "A kettle whistles when the water boils. Whoever hears it first makes the tea.",
						"Nobody argues with a kettle, because the kettle is always right about water.",
						"This is the end of the lesson, and it is as short as the patience of the people that are in the queue for the tea.").number("6")
				.more("Broken kettles", "A broken kettle hums. Mending it takes an hour and a spoon.")
				.table(new String[] {"Kettle", "Price"}, new String[] {"Copper", "5 coins"}, new String[] {"Iron", "3 coins"}, new String[] {"Glass", "9 coins"})
				.page("Dictionary", "Brewing and whistling are explained elsewhere, and a kettle is mentioned here too.").number("7")
				.print();
		book = reader.addAndRead(gm, file, "The Tea Book");
	}

	@Test
	void a_book_is_on_the_shelf_with_everything_known_about_it() {
		var shelf = reader.get(gm, "/books");

		assertThat(shelf).hasStatusOk();
		assertThat(this.<Integer>field(shelf, "$.most")).isEqualTo(40);
		assertThat(shelf).bodyJson().extractingPath("$.books[0]").asMap().containsEntry("title", "The Tea Book").containsEntry("pages", 3).containsEntry("read", 3)
				.containsEntry("state", "READY").containsEntry("place", 1).containsEntry("cover", true).containsEntry("language", "en")
				.containsEntry("size", file.length).containsKeys("added", "game", "kind");
	}

	@Test
	void the_words_about_a_book_can_be_corrected() {
		var revised = reader.send(gm, HttpMethod.PUT, "/books/" + book, """
				{"game": "draw-steel", "title": " Tea for heroes ", "kind": "EQUIPMENT", "language": "fr"}""");

		assertThat(revised).hasStatusOk().bodyJson().extractingPath("$").asMap().containsEntry("title", "Tea for heroes").containsEntry("game", "draw-steel")
				.containsEntry("kind", "EQUIPMENT").containsEntry("language", "fr");
		assertThat(reader.send(gm, HttpMethod.PUT, "/books/" + book, """
				{"game": "draw-steel", "title": " ", "kind": "EQUIPMENT", "language": null}""")).hasStatus(HttpStatus.UNPROCESSABLE_CONTENT);
		assertThat(reader.send(gm, HttpMethod.PUT, "/books/" + book, """
				{"game": "chess", "title": "Tea", "kind": "EQUIPMENT", "language": null}""")).hasStatus(HttpStatus.NOT_FOUND);
	}

	@Test
	void the_place_where_one_stopped_is_kept() {
		assertThat(reader.send(gm, HttpMethod.PUT, "/books/" + book + "/place", "{\"page\": 2}")).hasStatus(HttpStatus.NO_CONTENT);
		assertThat(this.<Integer>field(reader.get(gm, "/books"), "$.books[0].place")).isEqualTo(2);
		assertThat(reader.send(gm, HttpMethod.PUT, "/books/" + book + "/place", "{\"page\": 4}")).hasStatus(HttpStatus.UNPROCESSABLE_CONTENT);
	}

	@Test
	void the_file_is_answered_in_parts() throws Exception {
		var part = file(gm, HttpHeaders.RANGE, "bytes=10-19");

		assertThat(part).hasStatus(HttpStatus.PARTIAL_CONTENT).hasContentType(MediaType.APPLICATION_PDF)
				.hasHeader(HttpHeaders.CONTENT_RANGE, "bytes 10-19/" + file.length).hasHeader(HttpHeaders.CONTENT_LENGTH, "10")
				.hasHeader(HttpHeaders.CACHE_CONTROL, "private, no-cache, no-transform").hasHeader("X-Content-Type-Options", "nosniff");
		assertThat(part.getResponse().getContentAsByteArray()).isEqualTo(Arrays.copyOfRange(file, 10, 20));
		assertThat(file(gm, HttpHeaders.RANGE, "bytes=-5").getResponse().getContentAsByteArray()).isEqualTo(Arrays.copyOfRange(file, file.length - 5, file.length));
		assertThat(file(gm, HttpHeaders.RANGE, "bytes=" + file.length + "-")).hasStatus(HttpStatus.REQUESTED_RANGE_NOT_SATISFIABLE)
				.hasHeader(HttpHeaders.CONTENT_RANGE, "bytes */" + file.length);
	}

	@Test
	void without_a_range_the_whole_file_is_answered() throws Exception {
		var whole = reader.get(gm, "/books/" + book + "/file");

		assertThat(whole).hasStatusOk().hasHeader(HttpHeaders.ACCEPT_RANGES, "bytes");
		assertThat(whole.getResponse().getContentAsByteArray()).isEqualTo(file);
		assertThat(whole.getResponse().getHeader(HttpHeaders.CONTENT_DISPOSITION)).startsWith("inline;").contains("Tea");
	}

	@Test
	void a_question_for_the_size_brings_no_content() throws Exception {
		var size = reader.ask(gm, HttpMethod.HEAD, "/books/" + book + "/file", request -> request);

		assertThat(size).hasStatusOk().hasHeader(HttpHeaders.CONTENT_LENGTH, String.valueOf(file.length));
		assertThat(size.getResponse().getContentAsByteArray()).isEmpty();
	}

	@Test
	void whoever_has_the_file_already_is_told_so() {
		var tag = reader.get(gm, "/books/" + book + "/file").getResponse().getHeader(HttpHeaders.ETAG);

		assertThat(file(gm, HttpHeaders.IF_NONE_MATCH, tag)).hasStatus(HttpStatus.NOT_MODIFIED);
		assertThat(reader.ask(gm, HttpMethod.GET, "/books/" + book + "/file", request -> request.header(HttpHeaders.RANGE, "bytes=0-4").header(HttpHeaders.IF_RANGE, tag)))
				.hasStatus(HttpStatus.PARTIAL_CONTENT);
		assertThat(reader.ask(gm, HttpMethod.GET, "/books/" + book + "/file", request -> request.header(HttpHeaders.RANGE, "bytes=0-4").header(HttpHeaders.IF_RANGE, "\"old\"")))
				.hasStatusOk();
	}

	@Test
	void the_first_page_is_the_cover() throws Exception {
		var cover = reader.get(gm, "/books/" + book + "/cover");

		assertThat(cover).hasStatusOk().hasContentType(MediaType.IMAGE_JPEG);
		assertThat(ImageIO.read(new ByteArrayInputStream(cover.getResponse().getContentAsByteArray())).getWidth()).isBetween(400, 600);
	}

	@Test
	void the_contents_are_the_bookmarks_of_the_book() {
		var contents = reader.get(gm, "/books/" + book + "/contents");

		assertThat(this.<List<String>>field(contents, "$[*].title")).containsExactly("All about tea");
		assertThat(this.<String>field(contents, "$[0].printed")).isEqualTo("5");
	}

	@Test
	void a_book_without_bookmarks_has_its_headings() {
		var other = reader.addAndRead(gm, new BookPress().page("Spoons", "They are used for tea and for mending kettles.").more("Bent spoons", "They are used by magicians.").print(), "Spoons");

		var contents = reader.get(gm, "/books/" + other + "/contents");

		assertThat(this.<String>field(contents, "$[0].title")).isEqualTo("Spoons");
		assertThat(this.<String>field(contents, "$[0].chapters[0].title")).isEqualTo("Bent spoons");
	}

	@Test
	void a_search_names_the_heading_the_words_and_the_printed_page() {
		var found = reader.search(gm, "whistling");

		assertThat(this.<String>field(found, "$.passages[0].heading")).isEqualTo("Whistling");
		assertThat(this.<String>field(found, "$.passages[0].printed")).isEqualTo("6");
		assertThat(this.<Integer>field(found, "$.passages[0].page")).isEqualTo(2);
		assertThat(this.<String>field(found, "$.passages[0].book")).isEqualTo("The Tea Book");
		assertThat(this.<List<String>>field(found, "$.passages[0].words[?(@.hit == true)].text")).contains("whistles");
		assertThat(this.<Object>field(found, "$.meant")).isNull();
		assertThat(this.<Integer>field(found, "$.reading")).isZero();
	}

	@Test
	void a_table_is_found_as_a_table() {
		var found = reader.search(gm, "copper coins");

		assertThat(this.<String>field(found, "$.passages[0].kind")).isEqualTo("TABLE");
		assertThat(this.<List<String>>field(found, "$.passages[0].path")).containsExactly("Whistling");
	}

	@Test
	void there_is_more_when_not_everything_fits() {
		assertThat(this.<Boolean>field(reader.get(gm, "/books/search?game=fifth-edition&q=kettle&limit=1"), "$.more")).isTrue();
		assertThat(this.<Boolean>field(reader.get(gm, "/books/search?game=fifth-edition&q=kettle&limit=50"), "$.more")).isFalse();
	}

	@Test
	void other_games_are_not_searched() {
		assertThat(this.<List<Object>>field(reader.get(gm, "/books/search?game=draw-steel&q=kettle"), "$.passages")).isEmpty();
	}

	@Test
	void marks_stand_on_the_words() {
		var marks = reader.get(gm, "/books/" + book + "/pages/2/marks?q=whistl");

		assertThat(this.<List<Double>>field(marks, "$[*].x")).hasSize(2).allMatch(x -> x > 0.09 && x < 0.3);
		assertThat(this.<List<Double>>field(marks, "$[*].y")).allMatch(y -> y > 0.04 && y < 0.15);
	}

	@Test
	void a_removed_book_is_gone() {
		assertThat(reader.delete(gm, "/books/" + book)).hasStatus(HttpStatus.NO_CONTENT);

		assertThat(this.<List<Object>>field(reader.get(gm, "/books"), "$.books")).isEmpty();
		assertThat(reader.get(gm, "/books/" + book + "/file")).hasStatus(HttpStatus.NOT_FOUND);
		assertThat(this.<List<Object>>field(reader.search(gm, "kettle"), "$.passages")).isEmpty();
	}

	@Test
	void a_stranger_sees_nothing_of_it() {
		assertThat(this.<List<Object>>field(reader.get(stranger, "/books"), "$.books")).isEmpty();
		assertThat(this.<List<Object>>field(reader.search(stranger, "kettle"), "$.passages")).isEmpty();
		for (var path : List.of("/file", "/cover", "/contents", "/pages/2/marks?q=kettle")) {
			assertThat(reader.get(stranger, "/books/" + book + path)).hasStatus(HttpStatus.NOT_FOUND);
		}
		assertThat(reader.get(stranger, "/books/search?game=fifth-edition&q=kettle&book=" + book)).hasStatus(HttpStatus.NOT_FOUND);
		assertThat(reader.send(stranger, HttpMethod.PUT, "/books/" + book, """
				{"game": "draw-steel", "title": "Mine", "kind": "RULES", "language": null}""")).hasStatus(HttpStatus.NOT_FOUND);
		assertThat(reader.send(stranger, HttpMethod.PUT, "/books/" + book + "/place", "{\"page\": 2}")).hasStatus(HttpStatus.NOT_FOUND);
		assertThat(reader.delete(stranger, "/books/" + book)).hasStatus(HttpStatus.NOT_FOUND);
		assertThat(reader.get(gm, "/books/" + book + "/file")).hasStatusOk();
	}

	@Test
	void two_owners_of_one_file_have_their_own_words_about_it() {
		var other = reader.add(stranger, file, "Theirs");

		reader.send(stranger, HttpMethod.PUT, "/books/" + other + "/place", "{\"page\": 3}");

		assertThat(this.<String>field(reader.get(gm, "/books"), "$.books[0].title")).isEqualTo("The Tea Book");
		assertThat(this.<Integer>field(reader.get(gm, "/books"), "$.books[0].place")).isEqualTo(1);
		assertThat(other).isNotEqualTo(book);
		assertThat(UUID.fromString(this.<String>field(reader.search(stranger, "whistling"), "$.passages[0].bookId"))).hasToString(other);
	}

	private MvcTestResult file(String who, String header, String value) {
		return reader.ask(who, HttpMethod.GET, "/books/" + book + "/file", request -> request.header(header, value));
	}

	private <T> T field(MvcTestResult result, String path) {
		return read(result, path);
	}
}
