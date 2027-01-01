package ch.gdevxy.gemumasuta.identity.domain;

import ch.gdevxy.gemumasuta.shared.GmId;
import java.util.Optional;
import java.util.UUID;

/** At most one for each way to sign in. It goes with it. */
public interface SignInPictures {

	/** The same picture keeps its id. Nothing is kept for a way that is gone by now. */
	void keep(ExternalIdentity identity, byte[] picture);

	void drop(ExternalIdentity identity);

	Optional<byte[]> find(GmId gm, UUID id);
}
