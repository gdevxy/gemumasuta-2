package ch.gdevxy.gemumasuta.suggestion.domain;

import ch.gdevxy.gemumasuta.suggestion.domain.Field.Shape;
import ch.gdevxy.gemumasuta.suggestion.domain.Standing.Place;
import ch.gdevxy.gemumasuta.suggestion.domain.Standing.State;
import java.util.UUID;

/**
 * Other words in one place of a story.
 *
 * @param entry the only entry of a list it is about, null when it is about all of the field, or about one value of a sheet
 * @param before what was written there when it arrived
 * @param unread the game master had already changed that after the assistant read it
 * @param reason empty when the assistant gave none
 */
public record Change(UUID id, Target target, Field field, Entry entry, Rows before, Rows after, boolean unread, String reason) {

	Standing in(Story story) {
		var part = story.find(target.id()).orElse(null);
		var words = part == null ? null : part.words().get(field);
		if (words == null) {
			return gone(part);
		}
		if (field.shape() == Shape.VALUES) {
			return standing(part, words.under(key()), null);
		}
		if (entry == null) {
			return standing(part, words, null);
		}
		var at = entry.in(words);
		if (at == null) {
			at = words.placeOf(after);
		}
		return at == null ? gone(part) : standing(part, words.only(at), new Place(at, words.size()));
	}

	/** Of the value in a sheet. */
	String key() {
		return (before.size() > 0 ? before : after).text();
	}

	private Standing gone(Part part) {
		return new Standing(this, part == null ? target : part.target(), State.GONE, before, null);
	}

	private Standing standing(Part part, Rows now, Place place) {
		var fits = !unread && field.same(now, before);
		return new Standing(this, part.target(), field.same(now, after) ? State.ALREADY_SO : fits ? State.FITS : State.CHANGED_SINCE, now, place);
	}
}
