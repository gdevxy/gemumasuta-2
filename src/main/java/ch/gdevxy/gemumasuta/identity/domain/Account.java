package ch.gdevxy.gemumasuta.identity.domain;

import ch.gdevxy.gemumasuta.shared.GmId;

/** @param email null when the provider does not share it */
public record Account(GmId id, Profile profile) {

	public record Profile(String name, String email) {

		private static final String NAMELESS = "Game master";

		public Profile {
			name = name == null || name.isBlank() ? NAMELESS : name.strip();
			email = email == null || email.isBlank() ? null : email.strip();
		}
	}
}
