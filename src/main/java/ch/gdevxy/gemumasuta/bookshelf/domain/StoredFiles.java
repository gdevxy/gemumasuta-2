package ch.gdevxy.gemumasuta.bookshelf.domain;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

/** What is known about each file, whoever has it. */
public interface StoredFiles {

	Optional<UUID> find(Fingerprint fingerprint, Pieces pieces);

	/** Keeps the file from being removed until the transaction ends. @return false when it is gone already */
	boolean hold(UUID file);

	/** @return false when the same file is there already */
	boolean add(UUID file, Fingerprint fingerprint, Pieces pieces, int pages, List<Bookmark> bookmarks);

	List<Bookmark> bookmarks(UUID file);

	/** Waits for everybody who is just adding the file to their shelf. @return whether it was removed */
	boolean removeWithoutOwner(UUID file);

	/** Remembers what has to go from the storage, until it did. Does nothing for a file that is on a shelf, whoever was mistaken. */
	void discard(Discarded file);

	List<Discarded> discarded();

	void forget(Discarded file);

	/** @param handle of pieces that were never put together, or null */
	record Discarded(UUID file, String handle) {
	}
}
