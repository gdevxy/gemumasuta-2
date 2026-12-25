package ch.gdevxy.gemumasuta.script;

import com.fasterxml.jackson.annotation.JsonValue;
import java.util.UUID;

public record SessionId(@JsonValue UUID value) {

	public static SessionId random() {
		return new SessionId(UUID.randomUUID());
	}
}
