package ch.gdevxy.gemumasuta.bookshelf.adapter.out.persistence;

import ch.gdevxy.gemumasuta.bookshelf.BookKind;
import ch.gdevxy.gemumasuta.bookshelf.PassageKind;
import ch.gdevxy.gemumasuta.bookshelf.domain.BookWords;
import ch.gdevxy.gemumasuta.bookshelf.domain.Books;
import ch.gdevxy.gemumasuta.bookshelf.domain.Fingerprint;
import ch.gdevxy.gemumasuta.bookshelf.domain.Pieces;
import ch.gdevxy.gemumasuta.bookshelf.domain.ReadingQueue;
import ch.gdevxy.gemumasuta.bookshelf.domain.StoredFiles;
import ch.gdevxy.gemumasuta.bookshelf.domain.layout.PagePassage;
import ch.gdevxy.gemumasuta.bookshelf.domain.layout.PageText;
import ch.gdevxy.gemumasuta.bookshelf.domain.layout.PageText.PlacedWord;
import ch.gdevxy.gemumasuta.bookshelf.domain.layout.Spot;
import ch.gdevxy.gemumasuta.ruleset.GameKeys;
import ch.gdevxy.gemumasuta.shared.GmId;
import ch.gdevxy.gemumasuta.shared.Language;
import java.time.Duration;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;
import java.util.stream.Stream;
import org.springframework.boot.test.context.TestComponent;
import org.springframework.jdbc.core.simple.JdbcClient;

/** Puts books on shelves without files. */
@TestComponent
class Library {

	static final Duration PATIENCE = Duration.ofMinutes(2);

	private final Books books;
	private final StoredFiles files;
	private final ReadingQueue queue;
	private final JdbcClient jdbc;

	Library(Books books, StoredFiles files, ReadingQueue queue, JdbcClient jdbc) {
		this.books = books;
		this.files = files;
		this.queue = queue;
		this.jdbc = jdbc;
	}

	void clear() {
		jdbc.sql("DELETE FROM bookshelf.book").update();
		jdbc.sql("DELETE FROM bookshelf.file").update();
	}

	UUID file(int pages) {
		var file = UUID.randomUUID();
		files.add(file, new Fingerprint(file.toString().replace("-", "").repeat(2)), new Pieces(10), pages, List.of());
		return file;
	}

	UUID book(GmId gm, UUID file, String title) {
		var id = UUID.randomUUID();
		books.add(gm, id, file, UUID.randomUUID(), new BookWords(GameKeys.FIFTH_EDITION, title, BookKind.RULES, null));
		return id;
	}

	UUID unread(GmId gm, int pages) {
		var file = file(pages);
		book(gm, file, "Unread");
		return file;
	}

	@SafeVarargs
	final UUID read(GmId gm, Language language, String title, List<PagePassage>... pages) {
		var file = file(pages.length);
		var book = book(gm, file, title);
		var turn = queue.next(PATIENCE).orElseThrow();
		if (language != null) {
			queue.speaks(turn, language);
		}
		for (int page = 1; page <= pages.length; page++) {
			queue.done(turn, page(page, pages[page - 1]), false, PATIENCE);
		}
		queue.finish(turn);
		queue.leave(turn, Duration.ZERO);
		return book;
	}

	static PageText page(int number, List<PagePassage> passages) {
		var words = new ArrayList<PlacedWord>();
		passages.stream().flatMap(passage -> Stream.of((passage.heading() + " " + passage.text()).split("\\s+")))
				.forEach(word -> words.add(new PlacedWord(word, new Spot(500 + 1000 * (words.size() % 8), 500 + 200 * (words.size() / 8), 900, 150))));
		return new PageText(number, String.valueOf(number + 10), passages, words, List.of());
	}

	static PagePassage text(String heading, String text) {
		return new PagePassage(PassageKind.TEXT, heading, List.of(), true, false, text, List.of(), new Spot(500, 500, 8000, 1000));
	}

	static PagePassage under(String heading, String above, String text) {
		return new PagePassage(PassageKind.TEXT, heading, List.of(above), true, false, text, List.of(), new Spot(500, 500, 8000, 1000));
	}

	@SafeVarargs
	static PagePassage table(String heading, List<String>... rows) {
		var text = String.join("\n", Stream.of(rows).map(row -> String.join(" | ", row)).toList());
		return new PagePassage(PassageKind.TABLE, heading, List.of(), true, false, text, List.of(rows), new Spot(500, 500, 8000, 1000));
	}

	static PagePassage goingOn(String heading, String text) {
		return new PagePassage(PassageKind.TEXT, heading, List.of(), false, false, text, List.of(), new Spot(500, 500, 8000, 1000));
	}

	static PagePassage listing(String heading, String text) {
		return new PagePassage(PassageKind.TEXT, heading, List.of(), true, true, text, List.of(), new Spot(500, 500, 8000, 1000));
	}
}
