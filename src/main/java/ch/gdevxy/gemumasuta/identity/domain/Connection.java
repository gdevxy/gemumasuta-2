package ch.gdevxy.gemumasuta.identity.domain;

import ch.gdevxy.gemumasuta.shared.GmId;
import java.time.Instant;
import java.util.UUID;

/** An assistant that a game master lets into their stories. {@code host} is where access was sent to. */
public record Connection(UUID id, GmId gm, String assistant, String host, Instant since, Instant lastUsed) {

	public Connection {
		assistant = Question.nameOf(assistant, host);
	}
}
