package ch.gdevxy.gemumasuta.shared;

import java.util.Objects;
import java.util.UUID;

/** The game master who owns everything they write. Every use case receives one. */
public record GmId(UUID value) {

	public GmId {
		Objects.requireNonNull(value, "value");
	}
}
