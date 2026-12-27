package ch.gdevxy.gemumasuta.bookshelf.domain;

import java.io.InputStream;
import java.util.Optional;
import java.util.UUID;

/** Where the books themselves are kept. Nothing here holds a whole book in memory. */
public interface BookFiles {

	/** @return a handle for the pieces to come */
	String begin(UUID file);

	/** Sending a piece again replaces it. */
	void write(UUID file, String handle, int piece, byte[] content);

	/** Does nothing when that was done already. */
	void assemble(UUID file, String handle, int pieces);

	/** Whoever asks closes the stream, also before its end. */
	InputStream read(UUID file, long from, long length);

	void writeCover(UUID file, byte[] jpeg);

	Optional<byte[]> cover(UUID file);

	/** Removes the book, its cover, and pieces that were never put together. Does nothing when they are gone already. */
	void delete(UUID file, String handle);
}
