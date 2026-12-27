package ch.gdevxy.gemumasuta.illustration.domain;

import ch.gdevxy.gemumasuta.provider.AiProvider;
import ch.gdevxy.gemumasuta.shared.GmId;
import java.util.Optional;

public interface PortraitPainters {

	/**
	 * @param wanted who paints, or null for the game master's own choice
	 * @return a painter for one portrait, whom the caller closes. Empty when the game master has no such key
	 */
	Optional<PortraitPainter> of(GmId gm, AiProvider wanted);
}
