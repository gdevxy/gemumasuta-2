package ch.gdevxy.gemumasuta.identity.domain;

import ch.gdevxy.gemumasuta.shared.GmId;
import ch.gdevxy.gemumasuta.shared.Inputs;
import ch.gdevxy.gemumasuta.shared.Language;
import java.util.UUID;

/**
 * Who the provider says they are, and how they want to be seen here.
 *
 * @param language what their new stories start with, null until they choose one
 */
public record Account(GmId id, Profile profile, Look look, Language language) {

	/** The chosen name, or the one the provider knows. */
	public String name() {
		return look.name() == null ? profile.name() : look.name();
	}

	/** Whoever keeps the name the provider knows has not chosen one, and follows when it changes there. */
	public Account lookingLike(String name, Vignette vignette) {
		var chosen = profile.name().equals(name) ? null : name;
		return new Account(id, profile, new Look(chosen, vignette, look.picture()), language);
	}

	/**
	 * @param name null while the provider's name will do
	 * @param vignette null while nobody has chosen one
	 * @param picture null while the initials are shown
	 */
	public record Look(String name, Vignette vignette, Picture picture) {

		public static final Look NONE = new Look(null, null, null);

		private static final int LONGEST_NAME = 60;

		public Look {
			var tidy = Inputs.text("Your name", name, LONGEST_NAME);
			name = tidy.isEmpty() ? null : tidy;
		}
	}

	/** The one of a way to sign in. */
	public record Picture(String provider, UUID id) {
	}

	/** @param email null when the provider does not share it */
	public record Profile(String name, String email) {

		private static final String NAMELESS = "Game master";

		public Profile {
			name = name == null || name.isBlank() ? NAMELESS : name.strip();
			email = email == null || email.isBlank() ? null : email.strip();
		}
	}
}
