package ch.gdevxy.gemumasuta.bookshelf.adapter.in.web;

import static ch.gdevxy.gemumasuta.bookshelf.Reader.sha256;
import static ch.gdevxy.gemumasuta.bookshelf.Reader.somebody;
import static org.assertj.core.api.Assertions.assertThat;

import ch.gdevxy.gemumasuta.bookshelf.BookPress;
import ch.gdevxy.gemumasuta.bookshelf.BookshelfTest;
import ch.gdevxy.gemumasuta.bookshelf.Reader;
import java.nio.charset.StandardCharsets;
import java.util.List;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.test.web.servlet.assertj.MvcTestResult;

@BookshelfTest
class RoomTest {

	private static final long MB = 1024 * 1024;
	private static final long ROOM = 2048 * MB;

	@Autowired
	Reader reader;
	@Autowired
	JdbcClient jdbc;

	private String gm;

	@BeforeEach
	void a_game_master() {
		gm = somebody();
	}

	@Test
	void a_book_that_does_not_fit_any_more_is_refused_and_told_how_much_is_free() {
		shelved(gm, ROOM - 121 * MB + 1, hash("filler"));

		assertRefused(announce(121 * MB, "kettles"), 120);
		assertThat(uploads()).isEmpty();
	}

	@Test
	void books_on_their_way_take_room_too() {
		shelved(gm, ROOM - 300 * MB, hash("filler"));
		assertThat(announce(200 * MB, "kettles")).hasStatusOk();

		assertRefused(announce(200 * MB, "ropes"), 100);
		assertThat(room("$.used")).isEqualTo(ROOM - 100 * MB);
		assertThat(room("$.room")).isEqualTo(ROOM);

		shelved(gm, 300 * MB, hash("filler two"));
		assertThat(announce(200 * MB, "kettles")).hasStatusOk();
	}

	@Test
	void a_book_that_exactly_fits_is_welcome() {
		var file = small();
		shelved(gm, ROOM - file.length, hash("filler"));

		reader.add(gm, file, "Kettles");

		assertThat(room("$.used")).isEqualTo(ROOM);
		assertRefused(announce(1, "ropes"), 0);
	}

	@Test
	void a_shelf_above_the_limit_keeps_its_books() {
		shelved(gm, ROOM, hash("filler"));
		shelved(gm, ROOM, hash("filler two"));

		assertRefused(announce(1, "kettles"), 0);

		assertThat(Reader.<List<Object>>read(reader.get(gm, "/books"), "$.books")).hasSize(2);
		assertThat(room("$.used")).isEqualTo(2 * ROOM);
	}

	@Test
	void the_room_is_checked_again_when_the_book_is_put_on_the_shelf() {
		var file = small();
		var upload = reader.upload(gm, file, "Kettles");
		shelved(gm, ROOM - file.length + 1, hash("filler"));

		assertRefused(reader.finish(gm, upload), 0);

		assertThat(Reader.<List<Object>>read(reader.get(gm, "/books"), "$.books")).hasSize(1);
		assertThat(uploads()).isEmpty();
	}

	@Test
	void a_file_somebody_else_has_takes_room_in_full() {
		var shared = hash("shared");
		shelved(somebody(), 200 * MB, shared);
		shelved(gm, ROOM - 100 * MB, hash("filler"));

		assertRefused(reader.announce(gm, "Kettles", "fifth-edition", 200 * MB, shared, true), 100);
	}

	private void shelved(String owner, long size, String sha256) {
		var file = UUID.randomUUID();
		jdbc.sql("""
				INSERT INTO bookshelf.file (id, sha256, size, pages, bookmarks, state, read, turn, turn_expires)
				VALUES (:id, :sha256, :size, 1, '[]', 'READY', 1, :id, now() + interval '1 day')""")
				.param("id", file).param("sha256", sha256).param("size", size).update();
		jdbc.sql("INSERT INTO bookshelf.book (id, gm_id, file_id, game, title, kind) VALUES (:id, :gm, :file, 'fifth-edition', 'Heavy', 'RULES')")
				.param("id", UUID.randomUUID()).param("gm", UUID.fromString(owner)).param("file", file).update();
	}

	private static String hash(String of) {
		return sha256((of + UUID.randomUUID()).getBytes(StandardCharsets.UTF_8));
	}

	private MvcTestResult announce(long size, String title) {
		return reader.announce(gm, title, "fifth-edition", size, sha256((gm + title).getBytes(StandardCharsets.UTF_8)), true);
	}

	private void assertRefused(MvcTestResult result, int left) {
		assertThat(result).hasStatus(HttpStatus.UNPROCESSABLE_CONTENT);
		assertThat(Reader.<String>read(result, "$.detail")).isEqualTo("There is not enough room for this book. You have %d MB left of 2 GB.".formatted(left));
	}

	private long room(String path) {
		return Reader.<Number>read(reader.get(gm, "/books"), path).longValue();
	}

	private List<Object> uploads() {
		return Reader.read(reader.get(gm, "/books/uploads"), "$");
	}

	private static byte[] small() {
		return new BookPress().page("Kettle " + UUID.randomUUID(), "It whistles.").print();
	}
}
