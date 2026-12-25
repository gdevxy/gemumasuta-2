package ch.gdevxy.gemumasuta.illustration.domain;

import java.util.Optional;
import java.util.UUID;

/** Where the image itself is kept. */
public interface PictureFiles {

	void write(UUID picture, byte[] content);

	Optional<byte[]> read(UUID picture);

	/** Does nothing when the file is already gone. */
	void delete(UUID picture);
}
