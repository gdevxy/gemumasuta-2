package ch.gdevxy.gemumasuta.bookshelf.application;

import ch.gdevxy.gemumasuta.bookshelf.domain.BookFiles;
import ch.gdevxy.gemumasuta.bookshelf.domain.BookReader;
import ch.gdevxy.gemumasuta.bookshelf.domain.BookReader.GaveUpException;
import ch.gdevxy.gemumasuta.bookshelf.domain.ReadingQueue;
import ch.gdevxy.gemumasuta.bookshelf.domain.StoredFiles;
import ch.gdevxy.gemumasuta.bookshelf.domain.StoredFiles.Discarded;
import ch.gdevxy.gemumasuta.bookshelf.domain.Turn;
import ch.gdevxy.gemumasuta.bookshelf.domain.layout.PageText;
import jakarta.annotation.PreDestroy;
import java.nio.file.Path;
import java.time.Duration;
import java.util.Optional;
import java.util.concurrent.Semaphore;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicBoolean;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;

/**
 * Reads one book at a time, page by page. What is done is stored with every page, so that anybody can go on at any moment.
 * It works in a thread of its own, and opens files in a process of its own.
 * While nothing waits to be read it does nothing at all, because the service only goes to sleep when it is quiet.
 */
@Slf4j
@Service
@RequiredArgsConstructor
public class ReadingRoom {

	private static final int ATTEMPTS = 2;
	private static final int MOST_GIVEN_UP = 12;
	private static final Duration REST = Duration.ofMinutes(1);
	private static final Duration LONGEST_REST = Duration.ofHours(1);
	private static final Duration A_MOMENT = Duration.ofMillis(200);
	private static final Duration CLOSING_TAKES = Duration.ofSeconds(8);

	private final ReadingQueue queue;
	private final BookFiles files;
	private final StoredFiles stored;
	private final Disposal disposal;
	private final BookReader reader;
	private final Desk desk;
	private final BookshelfSettings settings;
	private final Semaphore asked = new Semaphore(0);
	private final AtomicBoolean working = new AtomicBoolean();
	private int troubles;
	private volatile boolean closing;
	private volatile Thread worker;

	/** Returns at once. */
	public void wake() {
		asked.release();
		if (!closing && working.compareAndSet(false, true)) {
			worker = Thread.ofVirtual().name("reading-room").start(this::work);
		}
	}

	private void work() {
		try {
			boolean goOn = true;
			while (!closing && goOn) {
				asked.drainPermits();
				goOn = pause(readAll());
			}
		} catch (InterruptedException _) {
			Thread.currentThread().interrupt();
		} finally {
			working.set(false);
		}
		if (asked.availablePermits() > 0) {
			wake();
		}
	}

	/** @return how long to wait before the next look, or nothing when every book is read */
	private Optional<Duration> readAll() {
		try {
			while (!closing && readNext()) {
				log.debug("A turn is over");
			}
			return queue.untilNext().map(A_MOMENT::plus);
		} catch (RuntimeException e) {
			log.warn("Reading books pauses", e);
			return Optional.of(longerRest());
		}
	}

	/** @return false when nobody has to look again */
	private boolean pause(Optional<Duration> rest) throws InterruptedException {
		if (rest.isEmpty()) {
			return asked.availablePermits() > 0;
		}
		asked.tryAcquire(rest.get().toMillis(), TimeUnit.MILLISECONDS);
		return true;
	}

	/** What fails again and again is tried less and less, or it would keep the service awake for ever. */
	private Duration longerRest() {
		var rest = REST.multipliedBy(1L << Math.min(troubles++, 6));
		return rest.compareTo(LONGEST_REST) < 0 ? rest : LONGEST_REST;
	}

	/** @return false when nothing waits to be read */
	public boolean readNext() {
		var next = queue.next(settings.patience());
		next.ifPresent(turn -> {
			var rest = Duration.ZERO;
			try {
				read(turn);
				troubles = 0;
			} catch (GaveUpException e) {
				log.info("File {} was given up near page {}: {}", turn.file(), turn.read() + 1, e.getMessage());
			} catch (RuntimeException e) {
				log.warn("File {} rests for a while", turn.file(), e);
				rest = longerRest();
			} finally {
				queue.leave(turn, rest);
				if (queue.isGone(turn)) {
					desk.clear(turn.file());
				}
			}
		});
		return next.isPresent();
	}

	boolean isWorking() {
		return working.get();
	}

	private void read(Turn turn) {
		var book = desk.open(turn.file(), turn.size());
		queue.attempt(turn);
		if (!turn.coverTried()) {
			paintCover(turn, book);
		}
		int done = turn.read();
		if (turn.attempts() >= ATTEMPTS && done < turn.pages()) {
			if (!leaveOut(turn, done + 1)) {
				return;
			}
			done++;
		}
		if (readPages(turn, book, done)) {
			queue.finish(turn);
			desk.clear(turn.file());
		}
	}

	/** One bad page is left out. When nearly nothing goes, the book is. */
	private boolean leaveOut(Turn turn, int page) {
		if (turn.givenUp() >= MOST_GIVEN_UP) {
			queue.giveUp(turn);
			desk.clear(turn.file());
			return false;
		}
		return queue.done(turn, PageText.unreadable(page, turn.path()), true, settings.patience());
	}

	private void paintCover(Turn turn, Path book) {
		queue.hasCover(turn, false);
		reader.cover(book).ifPresent(cover -> {
			files.writeCover(turn.file(), cover);
			queue.hasCover(turn, true);
			if (queue.isGone(turn)) {
				stored.discard(new Discarded(turn.file(), null));
				disposal.clear();
			}
		});
	}

	/** @return true when the book is read to the end */
	private boolean readPages(Turn turn, Path book, int done) {
		if (done >= turn.pages()) {
			return true;
		}
		long end = System.nanoTime() + settings.turn().toNanos();
		try (var reading = reader.read(book, done + 1, turn.path())) {
			reading.language().ifPresent(language -> queue.speaks(turn, language));
			for (int page = done + 1; page <= turn.pages(); page++) {
				if (!queue.done(turn, reading.next(), false, settings.patience())) {
					desk.clear(turn.file());
					return false;
				}
				if (closing || page < turn.pages() && (reading.isInTheWay() || System.nanoTime() > end && queue.othersWait(turn))) {
					return false;
				}
			}
		}
		return true;
	}

	/** Lets the page that is being read come to its end, so that the next start goes on at once. */
	@PreDestroy
	void close() throws InterruptedException {
		closing = true;
		asked.release();
		if (worker != null) {
			worker.join(CLOSING_TAKES);
		}
	}
}
