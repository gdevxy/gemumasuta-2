package ch.gdevxy.gemumasuta.identity.domain;

import java.net.URI;
import java.util.Optional;

public interface ProviderPictures {

	/** @return a small square JPEG, or nothing when it cannot be had now */
	Optional<byte[]> read(URI address);
}
