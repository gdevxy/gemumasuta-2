package ch.gdevxy.gemumasuta.assistant.domain;

import ch.gdevxy.gemumasuta.shared.GmId;
import java.util.Optional;

public interface Writers {

	boolean available(GmId gm);

	/** @return a writer for one piece of work, which the caller closes. Empty when the game master has no key */
	Optional<Writer> of(GmId gm);
}
