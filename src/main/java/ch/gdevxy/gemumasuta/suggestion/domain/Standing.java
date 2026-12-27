package ch.gdevxy.gemumasuta.suggestion.domain;

import ch.gdevxy.gemumasuta.suggestion.domain.Field.Shape;

/**
 * How a change fits the story right now.
 *
 * @param target called what it is called now
 * @param now the words it would replace. Those the assistant read when their place is gone
 * @param place where the entry is by now, null when it is gone and for a change that is not about one
 */
public record Standing(Change change, Target target, State state, Rows now, Place place) {

	/** CHANGED_SINCE: the game master wrote something else there after the assistant read it. ALREADY_SO: there is nothing left to do. */
	public enum State { FITS, CHANGED_SINCE, ALREADY_SO, GONE }

	/** @param of how many entries there are */
	public record Place(int at, int of) {
	}

	boolean canBeKept() {
		return state == State.FITS || state == State.CHANGED_SINCE;
	}

	Rows over(Rows words) {
		if (change.field().shape() == Shape.VALUES) {
			return words.with(change.key(), change.after());
		}
		return place == null ? change.after() : words.with(place.at(), change.after().all().getFirst());
	}
}
