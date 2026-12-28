package ch.gdevxy.gemumasuta.bookshelf.application;

import static ch.gdevxy.gemumasuta.bookshelf.Reader.read;
import static ch.gdevxy.gemumasuta.bookshelf.Reader.somebody;
import static org.assertj.core.api.Assertions.assertThat;
import static org.awaitility.Awaitility.await;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.doAnswer;
import static org.mockito.Mockito.doCallRealMethod;

import ch.gdevxy.gemumasuta.bookshelf.BookshelfTest;
import ch.gdevxy.gemumasuta.bookshelf.PassageKind;
import ch.gdevxy.gemumasuta.bookshelf.Reader;
import ch.gdevxy.gemumasuta.bookshelf.domain.BookFiles;
import ch.gdevxy.gemumasuta.bookshelf.domain.BookReader;
import ch.gdevxy.gemumasuta.bookshelf.domain.layout.Heading;
import ch.gdevxy.gemumasuta.bookshelf.domain.layout.PagePassage;
import ch.gdevxy.gemumasuta.bookshelf.domain.layout.PageText;
import ch.gdevxy.gemumasuta.bookshelf.domain.layout.Spot;
import ch.gdevxy.gemumasuta.shared.Language;
import java.io.IOException;
import java.io.UncheckedIOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.time.Duration;
import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.CopyOnWriteArrayList;
import java.util.concurrent.CountDownLatch;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Import;
import org.springframework.context.annotation.Primary;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.test.context.TestPropertySource;
import org.springframework.test.context.bean.override.mockito.MockitoSpyBean;
import org.springframework.test.web.servlet.assertj.MvcTestResult;

/** With a reader that fails on demand. */
@BookshelfTest
@Import(ReadingRoomTest.Scripted.class)
@TestPropertySource(properties = "gemumasuta.bookshelf.turn=0s")
class ReadingRoomTest {

	@Autowired
	Reader reader;
	@Autowired
	ScriptedReader script;

	@Autowired
	ReadingRoom room;
	@Autowired
	JdbcClient jdbc;
	@Autowired
	Arrivals arrivals;
	@MockitoSpyBean
	BookFiles files;

	private String gm;

	@BeforeEach
	void a_reader_without_trouble() {
		gm = somebody();
		script.deadly.clear();
		script.opened.clear();
		script.gate = new CountDownLatch(0);
		script.inTheWay = false;
		script.cover = Optional.empty();
		script.whilePainting = () -> { };
	}

	@Test
	void a_page_that_kills_every_reader_is_left_out() {
		script.deadly.add(3);

		var book = reader.addAndRead(gm, file(), "Kettles");

		assertThat(reader.state(gm, book)).isEqualTo("READY");
		assertThat(this.<List<Integer>>pages("whistles")).contains(1, 2, 4, 5).doesNotContain(3);
	}

	@Test
	void a_book_that_kills_nearly_every_reader_is_given_up() {
		for (int page = 1; page <= ScriptedReader.PAGES; page++) {
			script.deadly.add(page);
		}

		var book = reader.addAndRead(gm, file(), "Kettles");

		assertThat(reader.state(gm, book)).isEqualTo("FAILED");
	}

	@Test
	void two_books_get_on_at_the_same_time() {
		script.gate = new CountDownLatch(1);
		var first = reader.add(gm, file(), "Kettles");
		var other = somebody();
		var second = reader.add(other, file(), "Ladles");
		script.gate.countDown();

		await().atMost(Duration.ofSeconds(30)).until(() -> !"READING".equals(reader.state(gm, first)) && !"READING".equals(reader.state(other, second)));

		var changes = 0;
		for (int turn = 1; turn < script.opened.size(); turn++) {
			changes += script.opened.get(turn).equals(script.opened.get(turn - 1)) ? 0 : 1;
		}
		assertThat(changes).isGreaterThan(5);
	}

	@Test
	void what_is_read_already_is_found_while_the_rest_is_read() {
		script.gate = new CountDownLatch(1);
		var book = reader.add(gm, file(), "Kettles");

		var found = reader.search(gm, "whistles");
		assertThat(this.<Integer>field(found, "$.reading")).isOne();
		script.gate.countDown();

		await().atMost(Duration.ofSeconds(30)).until(() -> "READY".equals(reader.state(gm, book)));
	}

	@Test
	void a_book_removed_while_it_is_read_leaves_no_trace() {
		script.gate = new CountDownLatch(1);
		var book = reader.add(gm, file(), "Kettles");
		reader.delete(gm, "/books/" + book);
		script.gate.countDown();

		var next = reader.addAndRead(gm, file(), "Ladles");
		assertThat(reader.state(gm, next)).isEqualTo("READY");
	}

	@Test
	void the_copy_of_a_book_removed_while_its_reader_dies_does_not_stay_on_the_desk() {
		script.gate = new CountDownLatch(1);
		script.deadly.add(1);
		var book = reader.add(gm, file(), "Kettles");
		await().atMost(Duration.ofSeconds(10)).until(() -> !script.opened.isEmpty());
		var copy = script.opened.getFirst();
		reader.delete(gm, "/books/" + book);
		assertThat(Files.exists(copy)).isFalse();
		copyAgain(copy);
		script.gate.countDown();

		await().atMost(Duration.ofSeconds(10)).until(() -> !Files.exists(copy));
	}

	/** As if it had been removed just before it was laid down. */
	private static void copyAgain(Path copy) {
		try {
			Files.writeString(copy, "%PDF-");
		} catch (IOException e) {
			throw new UncheckedIOException(e);
		}
	}

	@Test
	void a_book_whose_reader_died_or_fell_asleep_is_read_to_the_end_when_its_turn_is_over() {
		var book = reader.addAndRead(gm, file(), "Kettles");
		var path = script.opened.getLast();
		script.opened.clear();
		await().atMost(Duration.ofSeconds(10)).until(() -> !room.isWorking());
		jdbc.sql("""
				UPDATE bookshelf.file SET state = 'READING', read = 5, attempts = 1, turn = gen_random_uuid(), turn_expires = now() + interval '1 second'
				WHERE id = (SELECT file_id FROM bookshelf.book WHERE id = :book)""").param("book", UUID.fromString(book)).update();
		jdbc.sql("DELETE FROM bookshelf.page WHERE number > 5 AND file_id = (SELECT file_id FROM bookshelf.book WHERE id = :book)").param("book", UUID.fromString(book)).update();

		room.wake();

		await().atMost(Duration.ofSeconds(20)).until(() -> "READY".equals(reader.state(gm, book)));
		assertThat(script.opened).containsOnly(path).isNotEmpty();
		assertThat(this.<List<Integer>>pages("whistles")).contains(1, 5, 6, ScriptedReader.PAGES);
		await().atMost(Duration.ofSeconds(10)).until(() -> !room.isWorking());
	}

	@Test
	void a_book_that_is_read_makes_room_after_every_page_while_another_arrives() {
		script.inTheWay = true;

		var book = reader.addAndRead(gm, file(), "Kettles");

		assertThat(reader.state(gm, book)).isEqualTo("READY");
		assertThat(script.opened).hasSize(ScriptedReader.PAGES);
	}

	@Test
	void a_cover_that_arrives_after_its_book_went_is_removed_later_when_the_storage_fails() {
		script.cover = Optional.of(new byte[] {1, 2, 3});
		var painting = new CountDownLatch(1);
		var goOn = new CountDownLatch(1);
		script.whilePainting = () -> {
			painting.countDown();
			goOn.await();
		};
		var book = reader.add(gm, file(), "Kettles");
		var stored = jdbc.sql("SELECT file_id FROM bookshelf.book WHERE id = :id").param("id", UUID.fromString(book)).query(UUID.class).single();
		var deleted = new CountDownLatch(1);
		try {
			await().atMost(Duration.ofSeconds(30)).until(() -> painting.getCount() == 0);
			reader.delete(gm, "/books/" + book);
			doAnswer(_ -> {
				deleted.countDown();
				throw new IllegalStateException("storage");
			}).when(files).delete(eq(stored), any());
		} finally {
			goOn.countDown();
		}
		await().atMost(Duration.ofSeconds(30)).until(() -> deleted.getCount() == 0);
		assertThat(files.cover(stored)).isPresent();
		doCallRealMethod().when(files).delete(any(), any());

		arrivals.clearOld(Instant.now());

		assertThat(files.cover(stored)).isEmpty();
	}

	private static byte[] file() {
		return ("%PDF-" + UUID.randomUUID()).getBytes(StandardCharsets.UTF_8);
	}

	private <T> T pages(String words) {
		return read(reader.get(gm, "/books/search?game=fifth-edition&limit=50&q={words}", words), "$.passages[*].page");
	}

	private <T> T field(MvcTestResult result, String path) {
		return read(result, path);
	}

	@TestConfiguration(proxyBeanMethods = false)
	static class Scripted {

		@Bean
		@Primary
		ScriptedReader scriptedReader() {
			return new ScriptedReader();
		}
	}

	interface Wait {

		void run() throws InterruptedException;
	}

	static class ScriptedReader implements BookReader {

		static final int PAGES = 20;

		final Set<Integer> deadly = ConcurrentHashMap.newKeySet();
		final List<Path> opened = new CopyOnWriteArrayList<>();
		volatile boolean inTheWay;
		volatile Optional<byte[]> cover = Optional.empty();
		volatile Wait whilePainting = () -> { };
		volatile CountDownLatch gate = new CountDownLatch(0);

		@Override
		public Inspection inspect(Path book) {
			return new Inspection(PAGES, false, List.of());
		}

		@Override
		public Optional<byte[]> cover(Path book) {
			try {
				whilePainting.run();
			} catch (InterruptedException e) {
				throw new GaveUpException("Interrupted");
			}
			return cover;
		}

		@Override
		public Reading read(Path book, int firstPage, List<Heading> path) {
			opened.add(book);
			return new Reading() {

				private int page = firstPage;

				@Override
				public Optional<Language> language() {
					return Optional.of(Language.ENGLISH);
				}

				@Override
				public PageText next() {
					try {
						gate.await();
					} catch (InterruptedException e) {
						throw new GaveUpException("Interrupted");
					}
					if (deadly.contains(page)) {
						throw new GaveUpException("Page " + page + " is deadly");
					}
					var passage = new PagePassage(PassageKind.TEXT, "Page " + page, List.of(), true, false, "A kettle whistles on this page, and somebody hears it.", List.of(),
							new Spot(0, 0, 1, 1));
					return new PageText(page++, null, List.of(passage), List.of(), List.of());
				}

				@Override
				public boolean isInTheWay() {
					return inTheWay;
				}

				@Override
				public void close() {
					// Nothing is open.
				}
			};
		}
	}
}
