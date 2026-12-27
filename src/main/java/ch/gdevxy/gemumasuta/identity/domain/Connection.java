package ch.gdevxy.gemumasuta.identity.domain;

import ch.gdevxy.gemumasuta.shared.GmId;
import java.time.Instant;
import java.util.UUID;

/**
 * An assistant that a game master lets into their stories.
 *
 * @param host where access was sent to
 * @param books whether it may read the books as well
 */
public record Connection(UUID id, GmId gm, String assistant, String host, boolean books, Instant since, Instant lastUsed) {
}
