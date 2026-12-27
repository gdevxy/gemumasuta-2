package ch.gdevxy.gemumasuta.bookshelf.domain;

import ch.gdevxy.gemumasuta.bookshelf.domain.layout.PageText;
import ch.gdevxy.gemumasuta.shared.Language;
import java.time.Duration;
import java.util.Optional;

/** The files that are not read to the end, and how far they are. It survives a restart. */
public interface ReadingQueue {

	/** Whoever waited longest comes first: first among game masters, then among their books. */
	Optional<Turn> next(Duration patience);

	/** How long until {@link #next} can have something again: when somebody's turn or a rest is over. Empty when every book is read. */
	Optional<Duration> untilNext();

	boolean othersWait(Turn turn);

	/** Says that a page is tried. Whoever dies while trying leaves a trace. */
	void attempt(Turn turn);

	void speaks(Turn turn, Language language);

	void hasCover(Turn turn, boolean cover);

	/**
	 * Stores the page and that it is done, both or nothing.
	 *
	 * @param givenUp nobody could read it
	 * @return false when the turn is over or the file is gone
	 */
	boolean done(Turn turn, PageText page, boolean givenUp, Duration patience);

	/** @return true when nobody has the book any more */
	boolean isGone(Turn turn);

	/** Nothing more is read, whatever is missing. */
	void giveUp(Turn turn);

	/** Every page is done. The pages say what came out of it. */
	void finish(Turn turn);

	/** Gives the turn back. @param rest how long nobody should try again */
	void leave(Turn turn, Duration rest);
}
