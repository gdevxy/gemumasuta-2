package ch.gdevxy.gemumasuta.illustration.domain;

import ch.gdevxy.gemumasuta.shared.GmId;
import java.util.Optional;

public interface PortraitPainters {

	/** @return a painter for one portrait, the one the game master chose, whom the caller closes. Empty without a key */
	Optional<PortraitPainter> of(GmId gm);
}
