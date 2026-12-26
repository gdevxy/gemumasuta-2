package ch.gdevxy.gemumasuta.suggestion.adapter.in.mcp;

import ch.gdevxy.gemumasuta.suggestion.domain.SuggestionId;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

/** Where the game master reads a suggestion. */
@Component
class Links {

	private final String publicAddress;

	Links(@Value("${gemumasuta.identity.public-address}") String publicAddress) {
		this.publicAddress = publicAddress;
	}

	String to(SuggestionId suggestion) {
		return publicAddress + "/suggestions/" + suggestion.value();
	}
}
