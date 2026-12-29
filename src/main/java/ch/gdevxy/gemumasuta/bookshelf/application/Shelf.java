package ch.gdevxy.gemumasuta.bookshelf.application;

import ch.gdevxy.gemumasuta.bookshelf.domain.BookFiles;
import ch.gdevxy.gemumasuta.bookshelf.domain.BookText;
import ch.gdevxy.gemumasuta.bookshelf.domain.BookText.Entry;
import ch.gdevxy.gemumasuta.bookshelf.domain.BookWords;
import ch.gdevxy.gemumasuta.bookshelf.domain.Books;
import ch.gdevxy.gemumasuta.bookshelf.domain.Chapter;
import ch.gdevxy.gemumasuta.bookshelf.domain.ShelvedBook;
import ch.gdevxy.gemumasuta.bookshelf.domain.StoredFiles;
import ch.gdevxy.gemumasuta.ruleset.Rulesets;
import ch.gdevxy.gemumasuta.shared.GmId;
import ch.gdevxy.gemumasuta.shared.InvalidInputException;
import ch.gdevxy.gemumasuta.shared.NotFoundException;
import java.io.InputStream;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;

/** What a game master does with the books they have. */
@Slf4j
@Service
@RequiredArgsConstructor
public class Shelf {

	private static final int MOST_HEADINGS = 5000;

	private final Books books;
	private final StoredFiles stored;
	private final BookFiles files;
	private final BookText text;
	private final Shelving shelving;
	private final Disposal disposal;
	private final Rulesets rulesets;

	public List<ShelvedBook> books(GmId gm) {
		return books.of(gm);
	}

	public int most() {
		return Shelving.MOST_BOOKS;
	}

	public long used(GmId gm) {
		return shelving.used(gm);
	}

	public long room() {
		return Shelving.ROOM;
	}

	public ShelvedBook book(GmId gm, UUID id) {
		return books.find(gm, id).orElseThrow(Shelf::noBook);
	}

	public ShelvedBook revise(GmId gm, UUID id, BookWords words) {
		if (!book(gm, id).words().game().equals(words.game())) {
			rulesets.offered(words.game());
		}
		if (!books.revise(gm, id, words)) {
			throw noBook();
		}
		return book(gm, id);
	}

	public void stopAt(GmId gm, UUID id, int page) {
		if (page < 1 || page > book(gm, id).pages()) {
			throw new InvalidInputException("This book has no such page.");
		}
		books.stopAt(gm, id, page);
	}

	public void remove(GmId gm, UUID id) {
		shelving.remove(gm, id);
		disposal.clear();
	}

	public void removeAll(GmId gm) {
		books.of(gm).forEach(book -> removeIfThere(gm, book.id()));
		disposal.clear();
	}

	private void removeIfThere(GmId gm, UUID id) {
		try {
			shelving.remove(gm, id);
		} catch (NotFoundException e) {
			log.debug("Somebody else removed book {} first", id, e);
		}
	}

	/** Whoever asks closes the stream, also before its end. */
	public InputStream read(ShelvedBook book, long from, long length) {
		return files.read(book.file(), from, length);
	}

	public byte[] cover(GmId gm, UUID id) {
		return files.cover(book(gm, id).file()).orElseThrow(() -> new NotFoundException("Cover"));
	}

	/** The book's own bookmarks, or its headings when it has none. */
	public List<Chapter> contents(GmId gm, UUID id) {
		var book = book(gm, id);
		var bookmarks = stored.bookmarks(book.file()).stream().map(bookmark -> new Entry(bookmark.title(), bookmark.depth(), bookmark.page())).toList();
		return Chapter.tree(bookmarks.isEmpty() ? text.headings(gm, id, MOST_HEADINGS) : bookmarks, printed(gm, id));
	}

	private Map<Integer, String> printed(GmId gm, UUID id) {
		var printed = new HashMap<Integer, String>();
		text.printed(gm, id).forEach(page -> printed.put(page.page(), page.printed()));
		return printed;
	}

	private static NotFoundException noBook() {
		return new NotFoundException("Book");
	}
}
