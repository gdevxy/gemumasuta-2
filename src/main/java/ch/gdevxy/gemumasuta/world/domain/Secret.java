package ch.gdevxy.gemumasuta.world.domain;

import ch.gdevxy.gemumasuta.shared.Inputs;
import java.util.UUID;

/** The constructor accepts whatever was stored. What a game master writes goes through {@link #written}. */
public record Secret(UUID id, String text) {

	private static final int LONGEST_TEXT = 5000;

	public static Secret written(UUID id, String text) {
		return new Secret(id, Inputs.requiredText("The secret", text, LONGEST_TEXT));
	}
}
