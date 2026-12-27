package ch.gdevxy.gemumasuta.bookshelf.domain;

import ch.gdevxy.gemumasuta.bookshelf.BookKind;
import ch.gdevxy.gemumasuta.ruleset.GameKey;
import ch.gdevxy.gemumasuta.shared.Inputs;
import ch.gdevxy.gemumasuta.shared.InvalidInputException;
import ch.gdevxy.gemumasuta.shared.Language;

/** What a game master says about a book. @param language null when nobody said */
public record BookWords(GameKey game, String title, BookKind kind, Language language) {

	private static final int LONGEST_TITLE = 200;

	public static BookWords written(GameKey game, String title, BookKind kind, Language language) {
		if (game == null) {
			throw new InvalidInputException("Choose the game this book is for.");
		}
		if (kind == null) {
			throw new InvalidInputException("Choose what kind of book this is.");
		}
		return new BookWords(game, Inputs.requiredText("The title", title, LONGEST_TITLE), kind, language);
	}
}
