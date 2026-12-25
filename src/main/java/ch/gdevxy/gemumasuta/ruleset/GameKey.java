package ch.gdevxy.gemumasuta.ruleset;

import com.fasterxml.jackson.annotation.JsonCreator;
import com.fasterxml.jackson.annotation.JsonValue;

/** Stable identifier of a supported game, such as {@code shadowrun-6e}. */
public record GameKey(@JsonValue String value) {

	public static final GameKey SHADOWRUN = new GameKey("shadowrun-6e");
	public static final GameKey PARANOIA = new GameKey("paranoia-perfect");

	@JsonCreator
	public GameKey {
		if (value == null || !value.matches("[a-z0-9-]{1,40}")) {
			throw new IllegalArgumentException("Not a game key: " + value);
		}
	}
}
