package ch.gdevxy.gemumasuta.suggestion.domain;

import java.util.UUID;

public record SuggestionId(UUID value) {

	public static SuggestionId random() {
		return new SuggestionId(UUID.randomUUID());
	}
}
