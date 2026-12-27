package ch.gdevxy.gemumasuta.bookshelf.domain;

import ch.gdevxy.gemumasuta.shared.Language;
import java.time.Instant;
import java.util.UUID;

/**
 * A book of one game master, with what is known about its file.
 *
 * @param spoken the language its text is in, or null while nobody knows
 * @param read how many pages are done
 */
public record ShelvedBook(UUID id, UUID file, BookWords words, Language spoken, long size, String sha256, int pages, int read, BookState state,
		int place, boolean cover, Instant added) {

	public Language language() {
		return words.language() == null ? spoken : words.language();
	}
}
