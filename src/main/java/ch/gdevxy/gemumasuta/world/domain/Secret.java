package ch.gdevxy.gemumasuta.world.domain;

import java.util.UUID;

public record Secret(UUID id, String text) {

	public Secret {
		text = Limits.requiredText("The secret", text, Limits.LONG_TEXT);
	}
}
