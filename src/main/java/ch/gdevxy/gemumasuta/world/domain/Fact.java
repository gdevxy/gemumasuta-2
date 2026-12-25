package ch.gdevxy.gemumasuta.world.domain;

import ch.gdevxy.gemumasuta.shared.InvalidInputException;
import ch.gdevxy.gemumasuta.world.WorldView.Origin;
import java.util.UUID;

/** Something that became true while playing. */
public record Fact(UUID id, String text, Origin origin) {

	public Fact {
		text = Limits.requiredText("The fact", text, Limits.LONG_TEXT);
		if (origin == null) {
			throw new InvalidInputException("Say where this fact comes from");
		}
	}

	public static Fact learned(String text, Origin origin) {
		return new Fact(UUID.randomUUID(), text, origin);
	}
}
