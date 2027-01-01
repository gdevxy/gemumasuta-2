package ch.gdevxy.gemumasuta.identity.domain;

import java.time.Instant;
import java.util.UUID;

/**
 * One of the sign-ins that lead to an account, with what its provider says about them.
 *
 * @param picture null when there is none
 */
public record WayToSignIn(ExternalIdentity identity, Account.Profile profile, Instant since, UUID picture) {

	public boolean isAt(String provider) {
		return identity.provider().equals(provider);
	}
}
