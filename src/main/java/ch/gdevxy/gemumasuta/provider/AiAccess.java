package ch.gdevxy.gemumasuta.provider;

import ch.gdevxy.gemumasuta.shared.GmId;
import java.util.Optional;

/** Lets other contexts work with a game master's own key, without ever seeing it. */
public interface AiAccess {

	boolean has(GmId gm, Job job);

	/** @return a client for one piece of work, which the caller closes. Empty without a key */
	Optional<AiClient> open(GmId gm, Job job);

	/** @return a client of this provider, whoever was chosen for the job. The caller closes it. Empty without a key */
	Optional<AiClient> open(GmId gm, AiProvider provider);
}
