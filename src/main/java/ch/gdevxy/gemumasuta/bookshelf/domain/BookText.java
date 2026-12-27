package ch.gdevxy.gemumasuta.bookshelf.domain;

import ch.gdevxy.gemumasuta.bookshelf.PageView;
import ch.gdevxy.gemumasuta.bookshelf.PassageKind;
import ch.gdevxy.gemumasuta.bookshelf.PageRef;
import ch.gdevxy.gemumasuta.bookshelf.PassageView;
import ch.gdevxy.gemumasuta.bookshelf.domain.layout.Spot;
import ch.gdevxy.gemumasuta.ruleset.GameKey;
import ch.gdevxy.gemumasuta.shared.GmId;
import java.util.Collection;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

/** The text of the books. Every method looks only at books of this game master. */
public interface BookText {

	/** The best first. For a price nothing, unless a table has one for the thing. */
	List<Hit> search(GmId gm, Scope scope, Question question, int most);

	/**
	 * @return the question with words that are in these books, without those that nothing there is close to.
	 * Nothing when the books have every word as it is
	 */
	Optional<Question> corrected(GmId gm, Scope scope, Question question);

	Optional<PageView> page(GmId gm, GameKey game, UUID book, int page);

	/** In their order, without pages that are not there. */
	List<PageView> pages(GmId gm, GameKey game, UUID book, int from, int to);

	List<PassageView> passages(GmId gm, GameKey game, Collection<UUID> ids);

	/** Where the words of the question stand on the page. */
	List<Spot> spots(GmId gm, UUID book, int page, Question question);

	/** Where each page of a book says its number. Pages without one are left out. */
	List<PageRef> printed(GmId gm, UUID book);

	/** The headings of a book in their order, with those above them. */
	List<Entry> headings(GmId gm, UUID book, int most);

	/** @param book null for all books of the game */
	record Scope(GameKey game, UUID book) {
	}

	record Hit(UUID id, PageRef at, PassageKind kind, String heading, List<String> path, List<Piece> words) {
	}

	record Piece(String text, boolean hit) {
	}

	record Entry(String heading, int depth, int page) {
	}
}
