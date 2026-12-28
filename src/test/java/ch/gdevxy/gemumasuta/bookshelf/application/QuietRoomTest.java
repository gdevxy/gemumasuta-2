package ch.gdevxy.gemumasuta.bookshelf.application;

import static org.assertj.core.api.Assertions.assertThat;
import static org.awaitility.Awaitility.await;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.atLeast;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.timeout;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import ch.gdevxy.gemumasuta.bookshelf.domain.BookFiles;
import ch.gdevxy.gemumasuta.bookshelf.domain.BookReader;
import ch.gdevxy.gemumasuta.bookshelf.domain.ReadingQueue;
import ch.gdevxy.gemumasuta.bookshelf.domain.StoredFiles;
import java.time.Duration;
import java.util.Optional;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

/** The service only goes to sleep while nothing here asks the database for anything. */
class QuietRoomTest {

	private ReadingQueue queue;
	private ReadingRoom room;

	@BeforeEach
	void a_room() {
		queue = mock();
		when(queue.next(any())).thenReturn(Optional.empty());
		when(queue.untilNext()).thenReturn(Optional.empty());
		room = new ReadingRoom(queue, mock(BookFiles.class), mock(StoredFiles.class), mock(Disposal.class), mock(BookReader.class), mock(Desk.class), new BookshelfSettings(null, Duration.ZERO, Duration.ofMinutes(2), Duration.ZERO, Duration.ZERO));
	}

	@AfterEach
	void close() throws InterruptedException {
		room.close();
	}

	@Test
	void whoever_has_nothing_to_read_looks_once_and_stops() {
		room.wake();

		await().until(() -> !room.isWorking());
		verify(queue, times(1)).next(any());
	}

	@Test
	void whoever_waits_for_somebodys_turn_to_end_looks_again_then() {
		when(queue.untilNext()).thenReturn(Optional.of(Duration.ofMillis(10)), Optional.empty());

		room.wake();

		await().until(() -> !room.isWorking());
		verify(queue, times(2)).next(any());
	}

	@Test
	void a_new_book_ends_the_waiting() {
		when(queue.untilNext()).thenReturn(Optional.of(Duration.ofHours(1)));
		room.wake();
		verify(queue, timeout(5_000)).untilNext();

		room.wake();

		verify(queue, timeout(5_000).atLeast(2)).next(any());
		assertThat(room.isWorking()).isTrue();
	}

	@Test
	void a_database_that_is_away_does_not_end_the_reading() {
		when(queue.next(any())).thenThrow(new IllegalStateException("Away")).thenReturn(Optional.empty());
		room.wake();
		verify(queue, timeout(5_000)).next(any());
		verify(queue, never()).untilNext();

		assertThat(room.isWorking()).isTrue();
		room.wake();

		await().until(() -> !room.isWorking());
		verify(queue, atLeast(2)).next(any());
	}
}
