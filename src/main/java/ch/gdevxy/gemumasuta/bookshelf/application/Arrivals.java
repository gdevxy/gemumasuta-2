package ch.gdevxy.gemumasuta.bookshelf.application;

import ch.gdevxy.gemumasuta.bookshelf.application.Desk.Copy;
import ch.gdevxy.gemumasuta.bookshelf.domain.BookFiles;
import ch.gdevxy.gemumasuta.bookshelf.domain.BookReader;
import ch.gdevxy.gemumasuta.bookshelf.domain.BookReader.Inspection;
import ch.gdevxy.gemumasuta.bookshelf.domain.BookWords;
import ch.gdevxy.gemumasuta.bookshelf.domain.Books;
import ch.gdevxy.gemumasuta.bookshelf.domain.ConflictException;
import ch.gdevxy.gemumasuta.bookshelf.domain.Fingerprint;
import ch.gdevxy.gemumasuta.bookshelf.domain.Pieces;
import ch.gdevxy.gemumasuta.bookshelf.domain.ShelvedBook;
import ch.gdevxy.gemumasuta.bookshelf.domain.Upload;
import ch.gdevxy.gemumasuta.bookshelf.domain.Uploads;
import ch.gdevxy.gemumasuta.shared.GmId;
import ch.gdevxy.gemumasuta.shared.InvalidInputException;
import ch.gdevxy.gemumasuta.shared.NotFoundException;
import java.io.IOException;
import java.io.InputStream;
import java.io.UncheckedIOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.time.Duration;
import java.time.Instant;
import java.util.Arrays;
import java.util.List;
import java.util.UUID;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.Semaphore;
import java.util.concurrent.TimeUnit;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;

/** Books on their way to the shelf. Whatever is sent twice, because an answer was lost, is answered twice. Not transactional as a whole, because moving a book takes long. */
@Slf4j
@Service
@RequiredArgsConstructor
public class Arrivals {

	private static final int MOST_PAGES = 2000;
	private static final int BEGINNING = 1024;
	private static final int PIECES_IN_MEMORY = 6;
	private static final Duration STAYS_FOR = Duration.ofDays(7);
	private static final Duration A_MOMENT = Duration.ofMillis(300);

	private final Uploads uploads;
	private final Books books;
	private final Shelving shelving;
	private final BookFiles files;
	private final BookReader reader;
	private final Desk desk;
	private final Disposal disposal;
	private final BookshelfSettings settings;
	private final Lines lines = new Lines();
	private final Semaphore room = new Semaphore(PIECES_IN_MEMORY);
	private final Semaphore table = new Semaphore(1, true);

	public List<Upload> list(GmId gm) {
		return uploads.of(gm);
	}

	public Upload begin(GmId gm, BookWords words, long size, String sha256, boolean mine) {
		if (!mine) {
			throw new InvalidInputException("Confirm that this is your own copy.");
		}
		return shelving.begin(gm, words, new Pieces(size), new Fingerprint(sha256));
	}

	/** A piece takes its place in memory only when all of it is here, so a slow line keeps nobody else waiting. */
	public Upload receive(GmId gm, UUID id, int number, InputStream content) throws IOException {
		var upload = find(gm, id);
		int length = upload.pieces().length(number);
		try (var _ = lines.take(gm)) {
			var arrived = desk.receive(content, length + 1);
			try {
				if (Files.size(arrived) != length) {
					throw new InvalidInputException("A part of this book arrived incomplete. Send it again.");
				}
				use(upload, number, arrived);
			} finally {
				Files.deleteIfExists(arrived);
			}
		}
		return find(gm, id);
	}

	private void use(Upload upload, int number, Path arrived) throws IOException {
		room.acquireUninterruptibly();
		try {
			var piece = Files.readAllBytes(arrived);
			if (upload.isKnown()) {
				compare(upload, number, piece);
			} else {
				store(upload, number, piece);
			}
		} finally {
			room.release();
		}
	}

	private void compare(Upload upload, int number, byte[] piece) throws IOException {
		if (!upload.askedFor().contains(number)) {
			return;
		}
		boolean same;
		try (var stored = files.read(upload.knownFile(), upload.pieces().start(number), piece.length)) {
			same = Arrays.equals(stored.readNBytes(piece.length), piece);
		} catch (RuntimeException e) {
			if (find(upload.gm(), upload.id()).isKnown()) {
				throw e;
			}
			return;
		}
		if (!same) {
			throw notAnnounced();
		}
		uploads.arrived(upload, number, true);
	}

	private void store(Upload upload, int number, byte[] piece) {
		var handle = upload.handle() == null ? begin(upload) : upload.handle();
		try {
			files.write(upload.file(), handle, number, piece);
			uploads.arrived(upload, number, false);
		} catch (RuntimeException e) {
			if (uploads.find(upload.gm(), upload.id()).isEmpty()) {
				leaveNothing(upload, handle);
				throw noUpload();
			}
			throw e;
		}
	}

	private String begin(Upload upload) {
		var handle = files.begin(upload.file());
		if (uploads.keepHandle(upload, handle)) {
			return handle;
		}
		var kept = uploads.find(upload.gm(), upload.id()).map(Upload::handle);
		if (kept.isEmpty()) {
			leaveNothing(upload, handle);
			throw noUpload();
		}
		if (!kept.get().equals(handle)) {
			files.delete(upload.file(), handle);
		}
		return kept.get();
	}

	/** For pieces that were on their way while the upload was given up. */
	private void leaveNothing(Upload upload, String handle) {
		shelving.forget(upload, handle);
		disposal.clear();
	}

	/** Whoever asks while somebody else does it waits for them. Whoever asks again afterwards gets the book. */
	public ShelvedBook finish(GmId gm, UUID id) {
		long end = System.nanoTime() + settings.waiting().toNanos();
		while (true) {
			var upload = uploads.find(gm, id);
			if (upload.isEmpty()) {
				return books.broughtBy(gm, id).orElseThrow(Arrivals::noUpload);
			}
			if (!upload.get().wanted().isEmpty()) {
				throw ConflictException.piecesMissing();
			}
			var turn = UUID.randomUUID();
			if (uploads.beginFinishing(upload.get(), turn, settings.finishing())) {
				return finish(upload.get(), turn);
			}
			if (System.nanoTime() > end) {
				throw ConflictException.beingFinished();
			}
			waitAMoment();
		}
	}

	private static void waitAMoment() {
		try {
			Thread.sleep(A_MOMENT);
		} catch (InterruptedException _) {
			Thread.currentThread().interrupt();
			throw ConflictException.beingFinished();
		}
	}

	private ShelvedBook finish(Upload upload, UUID turn) {
		var isDone = new CountDownLatch(1);
		Thread.ofVirtual().name("finishing").start(() -> keep(upload, turn, isDone));
		try {
			return upload.isKnown() ? shelving.shareKnown(upload) : check(upload);
		} catch (NotFoundException e) {
			return books.broughtBy(upload.gm(), upload.id()).orElseThrow(() -> e);
		} finally {
			isDone.countDown();
			uploads.stopFinishing(upload, turn);
			disposal.clear();
		}
	}

	/** Renews the turn while this process lives, however long the storage takes. */
	private void keep(Upload upload, UUID turn, CountDownLatch isDone) {
		try {
			while (!isDone.await(settings.finishing().toMillis() / 4, TimeUnit.MILLISECONDS)) {
				try {
					uploads.goOnFinishing(upload, turn, settings.finishing());
				} catch (RuntimeException e) {
					log.warn("The turn to finish upload {} was not renewed", upload.id(), e);
				}
			}
		} catch (InterruptedException _) {
			Thread.currentThread().interrupt();
		}
	}

	private ShelvedBook check(Upload upload) {
		try {
			files.assemble(upload.file(), upload.handle(), upload.pieces().count());
			return checkCopy(upload);
		} catch (InvalidInputException | NotFoundException e) {
			shelving.discard(upload);
			throw e;
		} catch (ConflictException e) {
			throw e;
		} catch (RuntimeException e) {
			if (uploads.find(upload.gm(), upload.id()).isEmpty()) {
				shelving.discard(upload);
				throw noUpload();
			}
			throw e;
		}
	}

	/** One at a time, because each copy takes its place on the disk. */
	private ShelvedBook checkCopy(Upload upload) {
		table.acquireUninterruptibly();
		try {
			var copy = desk.copy(upload.file(), upload.pieces().size());
			try {
				return putOnShelf(upload, copy);
			} finally {
				desk.throwAway(copy);
			}
		} finally {
			table.release();
		}
	}

	/** The copy lies ready before anybody knows about the book, because reading begins as soon as somebody does. */
	private ShelvedBook putOnShelf(Upload upload, Copy copy) {
		var inspection = inspect(upload, copy);
		desk.layDown(copy);
		boolean isRead = false;
		try {
			var book = shelving.shelve(upload, inspection);
			isRead = book.file().equals(upload.file());
			return book;
		} finally {
			if (!isRead) {
				desk.clear(upload.file());
			}
		}
	}

	private Inspection inspect(Upload upload, Copy copy) {
		if (!copy.sha256().equals(upload.fingerprint().sha256())) {
			throw notAnnounced();
		}
		if (!beginsLikePdf(copy.path())) {
			throw new InvalidInputException("This file is not a PDF. Choose another one.");
		}
		var inspection = reader.inspect(copy.path());
		if (inspection.locked()) {
			throw new InvalidInputException("This PDF opens only with a password. Save it without one, and add it again.");
		}
		if (inspection.pages() == 0) {
			throw new InvalidInputException("This PDF cannot be opened. It may be damaged.");
		}
		if (inspection.pages() > MOST_PAGES) {
			throw new InvalidInputException("This book has %,d pages. %,d is the most.".formatted(inspection.pages(), MOST_PAGES));
		}
		return inspection;
	}

	private static boolean beginsLikePdf(Path copy) {
		try (var content = Files.newInputStream(copy)) {
			return new String(content.readNBytes(BEGINNING), StandardCharsets.ISO_8859_1).contains("%PDF-");
		} catch (IOException e) {
			throw new UncheckedIOException(e);
		}
	}

	private static InvalidInputException notAnnounced() {
		return new InvalidInputException("What arrived is not the file you chose. Add the book again.");
	}

	public void cancel(GmId gm, UUID id) {
		shelving.discard(find(gm, id));
		disposal.clear();
	}

	public void cancelAll(GmId gm) {
		uploads.of(gm).forEach(shelving::discard);
		disposal.clear();
	}

	/** Forgets uploads that nobody went on with. */
	public void clearOld(Instant now) {
		uploads.untouchedSince(now.minus(STAYS_FOR)).forEach(shelving::discard);
		disposal.clearAgain(now);
	}

	private Upload find(GmId gm, UUID id) {
		return uploads.find(gm, id).orElseThrow(Arrivals::noUpload);
	}

	private static NotFoundException noUpload() {
		return new NotFoundException("Upload");
	}
}
