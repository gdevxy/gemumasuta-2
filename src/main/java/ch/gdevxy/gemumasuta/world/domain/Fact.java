package ch.gdevxy.gemumasuta.world.domain;

import ch.gdevxy.gemumasuta.shared.Inputs;
import ch.gdevxy.gemumasuta.shared.InvalidInputException;
import ch.gdevxy.gemumasuta.world.WorldView.Origin;
import java.util.UUID;

/**
 * Something that became true while playing.
 * The constructor accepts whatever was stored. What is new goes through {@link #learned}.
 */
public record Fact(UUID id, String text, Origin origin) {

	private static final int LONGEST_TEXT = 5000;

	public static Fact learned(String text, Origin origin) {
		if (origin == null) {
			throw new InvalidInputException("Say where this fact comes from");
		}
		return new Fact(UUID.randomUUID(), Inputs.requiredText("The fact", text, LONGEST_TEXT), origin);
	}
}
