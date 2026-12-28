package ch.gdevxy.gemumasuta.identity.domain;

import java.time.Instant;

/** One of the sign-ins that lead to an account, with what its provider says about them. */
public record WayToSignIn(ExternalIdentity identity, Account.Profile profile, Instant since) {

	public boolean isAt(String provider) {
		return identity.provider().equals(provider);
	}
}
