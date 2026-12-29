package ch.gdevxy.gemumasuta.bookshelf.application;

import ch.gdevxy.gemumasuta.bookshelf.BookRemoved;
import ch.gdevxy.gemumasuta.bookshelf.domain.BookReader.Inspection;
import ch.gdevxy.gemumasuta.bookshelf.domain.BookWords;
import ch.gdevxy.gemumasuta.bookshelf.domain.Books;
import ch.gdevxy.gemumasuta.bookshelf.domain.ConflictException;
import ch.gdevxy.gemumasuta.bookshelf.domain.Fingerprint;
import ch.gdevxy.gemumasuta.bookshelf.domain.Pieces;
import ch.gdevxy.gemumasuta.bookshelf.domain.ShelvedBook;
import ch.gdevxy.gemumasuta.bookshelf.domain.StoredFiles;
import ch.gdevxy.gemumasuta.bookshelf.domain.StoredFiles.Discarded;
import ch.gdevxy.gemumasuta.bookshelf.domain.Upload;
import ch.gdevxy.gemumasuta.bookshelf.domain.Uploads;
import ch.gdevxy.gemumasuta.ruleset.Rulesets;
import ch.gdevxy.gemumasuta.shared.GmId;
import ch.gdevxy.gemumasuta.shared.InvalidInputException;
import ch.gdevxy.gemumasuta.shared.NotFoundException;
import java.security.SecureRandom;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** The short transactions in which books come to a shelf and leave it. */
@Service
@Transactional
@RequiredArgsConstructor
class Shelving {

	static final int MOST_BOOKS = 40;
	static final long ROOM = 2L * 1024 * 1024 * 1024;
	private static final long MEGABYTE = 1024 * 1024;
	private static final int SAME_FILE_ATTEMPTS = 5;

	private final Books books;
	private final Uploads uploads;
	private final StoredFiles files;
	private final Rulesets rulesets;
	private final ApplicationEventPublisher events;
	private final SecureRandom random = new SecureRandom();

	Upload begin(GmId gm, BookWords words, Pieces pieces, Fingerprint fingerprint) {
		rulesets.offered(words.game());
		books.reserve(gm);
		if (books.has(gm, fingerprint)) {
			throw ConflictException.alreadyThere();
		}
		var open = uploads.find(gm, fingerprint, pieces);
		if (open.isPresent()) {
			uploads.revise(open.get(), words);
			return uploads.find(gm, open.get().id()).orElseThrow();
		}
		if (books.count(gm) + uploads.count(gm) >= MOST_BOOKS) {
			throw full();
		}
		requireRoom(used(gm), pieces);
		var upload = Upload.begin(gm, words, pieces, fingerprint, files.find(fingerprint, pieces).orElse(null), random);
		uploads.add(upload);
		return upload;
	}

	/** The file may go at this moment with its last owner. Then all of it is needed. */
	ShelvedBook shareKnown(Upload upload) {
		if (!files.hold(upload.knownFile())) {
			throw ConflictException.piecesMissing();
		}
		if (upload.handle() != null) {
			files.discard(new Discarded(upload.file(), upload.handle()));
		}
		return put(upload, upload.knownFile());
	}

	/** Somebody else may have brought the same file in the meantime. Then theirs is used, because this one was brought in full. */
	ShelvedBook shelve(Upload upload, Inspection inspection) {
		for (int attempt = 0; attempt < SAME_FILE_ATTEMPTS; attempt++) {
			if (files.add(upload.file(), upload.fingerprint(), upload.pieces(), inspection.pages(), inspection.bookmarks())) {
				events.publishEvent(new BookArrived());
				return put(upload, upload.file());
			}
			var same = files.find(upload.fingerprint(), upload.pieces());
			if (same.isPresent() && files.hold(same.get())) {
				files.discard(new Discarded(upload.file(), null));
				return put(upload, same.get());
			}
		}
		throw ConflictException.beingFinished();
	}

	private ShelvedBook put(Upload upload, UUID file) {
		books.reserve(upload.gm());
		if (!uploads.remove(upload)) {
			throw new NotFoundException("Upload");
		}
		if (books.count(upload.gm()) >= MOST_BOOKS) {
			throw full();
		}
		requireRoom(books.bytes(upload.gm()), upload.pieces());
		var id = UUID.randomUUID();
		if (!books.add(upload.gm(), id, file, upload.id(), upload.words())) {
			throw ConflictException.alreadyThere();
		}
		return books.find(upload.gm(), id).orElseThrow();
	}

	/** Of the books on the shelf and of those on their way. */
	long used(GmId gm) {
		return books.bytes(gm) + uploads.bytes(gm);
	}

	private static void requireRoom(long used, Pieces pieces) {
		if (used + pieces.size() > ROOM) {
			throw new InvalidInputException("There is not enough room for this book. You have %d MB left of %d GB."
					.formatted(Math.max(0, ROOM - used) / MEGABYTE, ROOM / MEGABYTE / 1024));
		}
	}

	private static InvalidInputException full() {
		return new InvalidInputException("Your shelf is full. %d books are the most, together with those on their way.".formatted(MOST_BOOKS));
	}

	void discard(Upload upload) {
		uploads.remove(upload);
		forget(upload, upload.handle());
	}

	/** @param handle of pieces that were sent, or null */
	void forget(Upload upload, String handle) {
		files.discard(new Discarded(upload.file(), handle));
	}

	void remove(GmId gm, UUID id) {
		var book = books.find(gm, id).orElseThrow(() -> new NotFoundException("Book"));
		books.remove(gm, id);
		if (files.removeWithoutOwner(book.file())) {
			files.discard(new Discarded(book.file(), null));
		}
		events.publishEvent(new BookRemoved(id));
	}
}
