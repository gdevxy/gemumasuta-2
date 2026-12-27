package ch.gdevxy.gemumasuta.bookshelf;

import ch.gdevxy.gemumasuta.ruleset.GameKey;
import ch.gdevxy.gemumasuta.shared.GmId;
import ch.gdevxy.gemumasuta.shared.Language;
import java.util.Collection;
import java.util.List;
import java.util.UUID;

/** How other contexts look things up in the books a game master brought. Somebody else's book does not exist for them. */
public interface Bookshelf {

	boolean hasBooks(GmId gm);

	List<BookCard> books(GmId gm, GameKey game);

	/** The best passages of all books of the game, the best first. Empty when nothing fits. */
	Lookup search(GmId gm, GameKey game, String words, int most);

	/** Passages with any of the words, those with the most of them first. Typing errors stay as they are. */
	List<PassageView> mentions(GmId gm, GameKey game, String words, int most);

	/** @throws ch.gdevxy.gemumasuta.shared.NotFoundException when the book is not one of this game master and game, or has no such page */
	PageView page(GmId gm, GameKey game, UUID book, int page);

	/**
	 * Without pages that the book does not have, or that nobody has read yet.
	 *
	 * @param to the last page wanted
	 * @throws ch.gdevxy.gemumasuta.shared.NotFoundException when the book is not one of this game master and game
	 */
	List<PageView> pages(GmId gm, GameKey game, UUID book, int from, int to);

	/** Such as those an answer refers to. Passages that are gone or belong to somebody else are left out. */
	List<PassageView> passages(GmId gm, GameKey game, Collection<UUID> ids);

	/** In the order asked for. Pages this game master does not have are left out. */
	List<PageRef> find(GmId gm, List<Place> places);

	/**
	 * @param language null while nobody knows
	 * @param readToTheEnd false while there is more to come, or when it cannot be searched
	 */
	record BookCard(UUID id, String title, BookKind kind, Language language, int pages, boolean readToTheEnd) {
	}

	/**
	 * @param meant what was looked for instead, because nothing had the words as written. Otherwise null
	 * @param loose true when no passage has all the words, and these have only some
	 */
	record Lookup(List<PassageView> passages, String meant, boolean loose) {
	}

	record Place(UUID book, int page) {
	}
}
