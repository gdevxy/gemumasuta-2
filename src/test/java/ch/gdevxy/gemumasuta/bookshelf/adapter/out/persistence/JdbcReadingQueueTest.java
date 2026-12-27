package ch.gdevxy.gemumasuta.bookshelf.adapter.out.persistence;

import static ch.gdevxy.gemumasuta.bookshelf.adapter.out.persistence.Library.PATIENCE;
import static ch.gdevxy.gemumasuta.bookshelf.adapter.out.persistence.Library.page;
import static ch.gdevxy.gemumasuta.bookshelf.adapter.out.persistence.Library.text;
import static org.assertj.core.api.Assertions.assertThat;

import ch.gdevxy.gemumasuta.bookshelf.domain.BookState;
import ch.gdevxy.gemumasuta.bookshelf.domain.Books;
import ch.gdevxy.gemumasuta.bookshelf.domain.ReadingQueue;
import ch.gdevxy.gemumasuta.bookshelf.domain.StoredFiles;
import ch.gdevxy.gemumasuta.bookshelf.domain.Turn;
import ch.gdevxy.gemumasuta.bookshelf.domain.layout.PageText;
import ch.gdevxy.gemumasuta.shared.GmId;
import java.time.Duration;
import java.util.HashSet;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import java.util.concurrent.Callable;
import java.util.concurrent.Executors;
import java.util.stream.Collectors;
import java.util.stream.IntStream;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.jdbc.core.simple.JdbcClient;

@QuietBookshelfTest
class JdbcReadingQueueTest {

	private static final String LONG_ENOUGH = "A kettle whistles when the water boils, and everybody hears it.";

	@Autowired
	ReadingQueue queue;
	@Autowired
	Library library;
	@Autowired
	StoredFiles files;
	@Autowired
	Books books;
	@Autowired
	JdbcClient jdbc;

	private GmId gm;
	private GmId other;

	@BeforeEach
	void an_empty_library() {
		library.clear();
		gm = new GmId(UUID.randomUUID());
		other = new GmId(UUID.randomUUID());
	}

	@Test
	void a_book_has_one_reader_at_a_time() throws Exception {
		library.unread(gm, 3);
		library.unread(gm, 3);

		try (var threads = Executors.newVirtualThreadPerTaskExecutor()) {
			var turns = threads.invokeAll(IntStream.range(0, 8).<Callable<Optional<Turn>>>mapToObj(_ -> () -> queue.next(PATIENCE)).toList());
			var given = new HashSet<UUID>();
			int count = 0;
			for (var turn : turns) {
				if (turn.get().isPresent()) {
					given.add(turn.get().get().file());
					count++;
				}
			}
			assertThat(count).isEqualTo(2);
			assertThat(given).hasSize(2);
		}
	}

	@Test
	void whoever_comes_after_a_crash_goes_on_after_the_last_page() {
		library.unread(gm, 3);
		var crashed = queue.next(PATIENCE).orElseThrow();
		queue.attempt(crashed);
		queue.done(crashed, page(1, List.of(text("Kettles", LONG_ENOUGH))), false, PATIENCE);
		queue.attempt(crashed);
		assertThat(queue.next(PATIENCE)).isEmpty();
		runOut();

		var next = queue.next(PATIENCE).orElseThrow();

		assertThat(next).returns(1, Turn::read).returns(1, Turn::attempts).returns(crashed.file(), Turn::file);
	}

	@Test
	void whoever_lost_the_turn_writes_nothing() {
		library.unread(gm, 3);
		var late = queue.next(PATIENCE).orElseThrow();
		runOut();
		var next = queue.next(PATIENCE).orElseThrow();

		assertThat(queue.done(late, page(1, List.of(text("Late", LONG_ENOUGH))), false, PATIENCE)).isFalse();
		queue.giveUp(late);
		queue.leave(late, Duration.ofHours(1));

		assertThat(queue.done(next, page(1, List.of(text("Next", LONG_ENOUGH))), false, PATIENCE)).isTrue();
		assertThat(jdbc.sql("SELECT heading FROM bookshelf.passage").query(String.class).list()).containsExactly("Next");
	}

	@Test
	void game_masters_take_turns_whatever_they_brought() {
		var first = library.unread(gm, 3);
		var second = library.unread(gm, 3);
		var third = library.unread(gm, 3);
		var theirs = library.unread(other, 3);

		var order = IntStream.range(0, 6).mapToObj(_ -> {
			var turn = queue.next(PATIENCE).orElseThrow();
			queue.leave(turn, Duration.ZERO);
			return turn.file();
		}).toList();

		assertThat(order.subList(0, 2)).contains(theirs);
		assertThat(IntStream.range(0, 6).filter(turn -> order.get(turn).equals(theirs)).count()).isEqualTo(3);
		assertThat(order.stream().filter(file -> !file.equals(theirs)).collect(Collectors.toSet())).containsExactlyInAnyOrder(first, second, third);
	}

	@Test
	void a_book_that_rests_is_not_tried() {
		library.unread(gm, 3);
		var turn = queue.next(PATIENCE).orElseThrow();

		queue.leave(turn, Duration.ofMinutes(1));

		assertThat(queue.next(PATIENCE)).isEmpty();
	}

	@Test
	void whoever_waits_knows_for_how_long() {
		assertThat(queue.untilNext()).isEmpty();
		library.unread(gm, 3);
		assertThat(queue.untilNext()).contains(Duration.ZERO);

		var turn = queue.next(PATIENCE).orElseThrow();
		assertThat(queue.untilNext().orElseThrow()).isBetween(PATIENCE.minusSeconds(30), PATIENCE);

		queue.leave(turn, Duration.ofSeconds(20));
		assertThat(queue.untilNext().orElseThrow()).isBetween(Duration.ofSeconds(1), Duration.ofSeconds(20));
		runOut();
		assertThat(queue.untilNext()).contains(Duration.ZERO);
	}

	@Test
	void a_book_that_was_removed_ends_the_turn() {
		var file = library.file(3);
		var book = library.book(gm, file, "Kettles");
		var turn = queue.next(PATIENCE).orElseThrow();
		assertThat(queue.isGone(turn)).isFalse();

		books.remove(gm, book);
		files.removeWithoutOwner(file);

		assertThat(queue.done(turn, page(1, List.of(text("Kettles", LONG_ENOUGH))), false, PATIENCE)).isFalse();
		assertThat(queue.isGone(turn)).isTrue();
	}

	@Test
	void pages_say_whether_a_book_has_text() {
		assertThat(stateAfter(page(1, List.of(text("Kettles", LONG_ENOUGH))))).isEqualTo(BookState.READY);
		assertThat(stateAfter(page(1, List.of()))).isEqualTo(BookState.PICTURES);
	}

	@Test
	void a_book_nobody_can_read_failed() {
		library.unread(gm, 1);
		var turn = queue.next(PATIENCE).orElseThrow();
		queue.done(turn, PageText.unreadable(1, List.of()), true, PATIENCE);
		queue.finish(turn);

		assertThat(books.of(gm).getFirst().state()).isEqualTo(BookState.FAILED);
	}

	@Test
	void reading_a_page_again_replaces_it() {
		library.unread(gm, 2);
		var turn = queue.next(PATIENCE).orElseThrow();
		queue.done(turn, page(1, List.of(text("Once", LONG_ENOUGH))), false, PATIENCE);
		queue.done(turn, page(1, List.of(text("Again", LONG_ENOUGH))), false, PATIENCE);

		assertThat(jdbc.sql("SELECT heading FROM bookshelf.passage").query(String.class).list()).containsExactly("Again");
	}

	private BookState stateAfter(PageText page) {
		library.clear();
		library.unread(gm, 1);
		var turn = queue.next(PATIENCE).orElseThrow();
		queue.done(turn, page, false, PATIENCE);
		queue.finish(turn);
		return books.of(gm).getFirst().state();
	}

	private void runOut() {
		jdbc.sql("UPDATE bookshelf.file SET turn_expires = now() - interval '1 second'").update();
	}
}
