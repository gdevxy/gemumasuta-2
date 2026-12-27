package ch.gdevxy.gemumasuta.suggestion.domain;

import java.util.Arrays;
import java.util.List;

/**
 * One entry of a list, and what was written around it, because entries have no ids.
 *
 * @param at its number in the list when the change arrived
 * @param all a mark for every entry of that list
 */
public record Entry(int at, List<String> all) {

	private static final int NOWHERE = -1;

	public Entry {
		all = List.copyOf(all);
	}

	static Entry of(int at, Rows list) {
		return new Entry(at, list.marks());
	}

	/**
	 * Finds it by its words. When they are different, it is whatever stands in the same place between the entries that are
	 * still there, so two entries are never found in one place.
	 *
	 * @return null when nobody can tell
	 */
	Integer in(Rows list) {
		var now = list.marks();
		var places = placesIn(now);
		if (places[at] != NOWHERE) {
			return places[at];
		}
		var from = at;
		while (from > 0 && places[from - 1] == NOWHERE) {
			from--;
		}
		var to = at;
		while (to < all.size() && places[to] == NOWHERE) {
			to++;
		}
		var start = from == 0 ? 0 : places[from - 1] + 1;
		var end = to == all.size() ? now.size() : places[to];
		if (end - start != to - from || Arrays.stream(places).anyMatch(place -> place >= start && place < end)) {
			return null;
		}
		return start + at - from;
	}

	/** Where each entry with the same words is by now. The ends count first, so that equal entries keep their order. */
	private int[] placesIn(List<String> now) {
		var places = new int[all.size()];
		Arrays.fill(places, NOWHERE);
		var taken = new boolean[now.size()];
		var shorter = Math.min(all.size(), now.size());
		for (var i = 0; i < shorter && all.get(i).equals(now.get(i)); i++) {
			places[i] = i;
			taken[i] = true;
		}
		for (int i = all.size() - 1, j = now.size() - 1; i >= 0 && j >= 0 && places[i] == NOWHERE && !taken[j] && all.get(i).equals(now.get(j)); i--, j--) {
			places[i] = j;
			taken[j] = true;
		}
		for (var i = 0; i < places.length; i++) {
			for (var j = 0; j < taken.length && places[i] == NOWHERE; j++) {
				if (!taken[j] && all.get(i).equals(now.get(j))) {
					places[i] = j;
					taken[j] = true;
				}
			}
		}
		return places;
	}
}
