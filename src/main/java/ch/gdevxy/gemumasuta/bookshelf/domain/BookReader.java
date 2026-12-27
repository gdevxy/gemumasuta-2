package ch.gdevxy.gemumasuta.bookshelf.domain;

import ch.gdevxy.gemumasuta.bookshelf.domain.layout.Heading;
import ch.gdevxy.gemumasuta.bookshelf.domain.layout.PageText;
import ch.gdevxy.gemumasuta.shared.Language;
import java.nio.file.Path;
import java.util.List;
import java.util.Optional;

/** Opens files that strangers made. Whatever is in them, it answers or gives up within limits of time and memory. */
public interface BookReader {

	/** Without pages when it cannot be opened. */
	Inspection inspect(Path book);

	/** @return the first page as a small JPEG, or nothing when it cannot be painted */
	Optional<byte[]> cover(Path book);

	/**
	 * @param firstPage to read, from 1
	 * @param path the headings that go on from the page before
	 */
	Reading read(Path book, int firstPage, List<Heading> path) throws GaveUpException;

	/** @param locked it opens only with a password */
	record Inspection(int pages, boolean locked, List<Bookmark> bookmarks) {

		public static final Inspection UNREADABLE = new Inspection(0, false, List.of());
	}

	interface Reading extends AutoCloseable {

		Optional<Language> language();

		/** Pages come one after the other. One that makes no sense comes without text. */
		PageText next() throws GaveUpException;

		/** Whether somebody at a screen waits for the memory that this takes. */
		default boolean isInTheWay() {
			return false;
		}

		@Override
		void close();
	}

	/** It took too long or too much memory. */
	class GaveUpException extends RuntimeException {

		public GaveUpException(String message) {
			super(message);
		}
	}
}
