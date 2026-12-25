package ch.gdevxy.gemumasuta.play;

import ch.gdevxy.gemumasuta.script.SessionId;
import ch.gdevxy.gemumasuta.shared.GmId;
import java.util.Optional;

public interface Evenings {

	/** Empty when the session has not been played yet. */
	Optional<EveningView> of(GmId gm, SessionId session);
}
