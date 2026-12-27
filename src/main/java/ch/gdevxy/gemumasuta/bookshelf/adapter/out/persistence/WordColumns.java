package ch.gdevxy.gemumasuta.bookshelf.adapter.out.persistence;

import ch.gdevxy.gemumasuta.bookshelf.domain.BookWords;
import ch.gdevxy.gemumasuta.shared.Language;
import java.util.HashMap;
import java.util.Map;

/** What a game master says about a book, as it is stored for books and for uploads. */
final class WordColumns {

	private WordColumns() {
	}

	static Map<String, Object> of(BookWords words) {
		var columns = new HashMap<String, Object>();
		columns.put("game", words.game().value());
		columns.put("title", words.title());
		columns.put("kind", words.kind().name());
		columns.put("language", code(words.language()));
		return columns;
	}

	static String code(Language language) {
		return language == null ? null : language.code();
	}

	static Language language(String code) {
		return code == null ? null : Language.of(code);
	}
}
