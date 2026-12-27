package ch.gdevxy.gemumasuta.suggestion.adapter.in.mcp;

import ch.gdevxy.gemumasuta.script.SessionId;
import ch.gdevxy.gemumasuta.shared.InvalidInputException;
import ch.gdevxy.gemumasuta.suggestion.domain.SuggestionId;
import ch.gdevxy.gemumasuta.world.CampaignId;
import java.util.UUID;

/** Reads the ids that an assistant copies from an earlier answer. */
final class Ids {

	private Ids() {
	}

	static CampaignId story(String id) {
		return new CampaignId(read(id, "a story", "list_stories"));
	}

	static SessionId session(String id) {
		return new SessionId(read(id, "a session", "list_stories or read_story"));
	}

	static SuggestionId suggestion(String id) {
		return new SuggestionId(read(id, "a suggestion", "list_waiting_suggestions"));
	}

	static UUID book(String id) {
		return read(id, "a book", "search_books");
	}

	private static UUID read(String id, String what, String where) {
		try {
			return UUID.fromString(id.strip());
		} catch (IllegalArgumentException e) {
			throw new InvalidInputException("\"%s\" is not the id of %s. Take the id from %s".formatted(id, what, where));
		}
	}
}
