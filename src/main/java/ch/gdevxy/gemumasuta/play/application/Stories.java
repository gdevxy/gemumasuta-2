package ch.gdevxy.gemumasuta.play.application;

import ch.gdevxy.gemumasuta.play.domain.Story;
import ch.gdevxy.gemumasuta.script.Scripts;
import ch.gdevxy.gemumasuta.script.SessionId;
import ch.gdevxy.gemumasuta.shared.GmId;
import ch.gdevxy.gemumasuta.world.Worlds;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;

@Component
@RequiredArgsConstructor
class Stories {

	private final Worlds worlds;
	private final Scripts scripts;

	/** Fails with "not found" for a session of another game master. */
	Story of(GmId gm, SessionId id) {
		var session = scripts.view(gm, id);
		return new Story(worlds.view(gm, session.campaignId()), session);
	}
}
