package ch.gdevxy.gemumasuta.bookshelf.adapter.in.web;

import ch.gdevxy.gemumasuta.bookshelf.BookKind;
import ch.gdevxy.gemumasuta.bookshelf.domain.BookState;
import ch.gdevxy.gemumasuta.bookshelf.domain.ShelvedBook;
import ch.gdevxy.gemumasuta.ruleset.GameKey;
import ch.gdevxy.gemumasuta.shared.Language;
import java.time.Instant;
import java.util.UUID;

record BookResponse(UUID id, GameKey game, String title, BookKind kind, Language language, long size, int pages, int read, BookState state, int place,
		boolean cover, Instant added) {

	static BookResponse of(ShelvedBook book) {
		return new BookResponse(book.id(), book.words().game(), book.words().title(), book.words().kind(), book.language(), book.size(), book.pages(),
				book.read(), book.state(), book.place(), book.cover(), book.added());
	}
}
