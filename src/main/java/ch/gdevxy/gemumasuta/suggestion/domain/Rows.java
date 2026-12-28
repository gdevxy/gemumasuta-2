package ch.gdevxy.gemumasuta.suggestion.domain;

import ch.gdevxy.gemumasuta.script.Atmosphere;
import ch.gdevxy.gemumasuta.script.DayTime;
import ch.gdevxy.gemumasuta.script.Season;
import ch.gdevxy.gemumasuta.script.Weather;
import java.util.Collection;
import java.util.List;
import java.util.stream.IntStream;
import java.util.stream.Stream;

/** The words of a field in one form for all: a text is one row with one cell, and a list has a row for each entry. */
public record Rows(List<List<String>> all) {

	private static final int LENGTH_OF_MARK = 8;

	static final Rows NONE = new Rows(List.of());

	public Rows {
		all = all.stream().map(List::copyOf).toList();
	}

	public static Rows of(String text) {
		return new Rows(List.of(List.of(text)));
	}

	/** One row with an empty cell for what is unknown, or no row for the usual one of its place. */
	public static Rows ofAtmosphere(Atmosphere atmosphere) {
		return atmosphere == null ? NONE : new Rows(List.of(Stream.of(atmosphere.time(), atmosphere.season(), atmosphere.weather())
				.map(part -> part == null ? "" : part.name()).toList()));
	}

	public static Rows ofEach(Collection<String> texts) {
		return new Rows(texts.stream().map(List::of).toList());
	}

	/** Of a field that is a single text. */
	String text() {
		return all.getFirst().getFirst();
	}

	Atmosphere atmosphere() {
		if (all.isEmpty()) {
			return null;
		}
		var row = all.getFirst();
		return new Atmosphere(DayTime.valueOf(row.get(0)), row.get(1).isEmpty() ? null : Season.valueOf(row.get(1)),
				row.get(2).isEmpty() ? null : Weather.valueOf(row.get(2)));
	}

	/** Of a list whose entries are single texts. */
	List<String> texts() {
		return all.stream().map(List::getFirst).toList();
	}

	int size() {
		return all.size();
	}

	/** One for each entry. */
	List<String> marks() {
		return all.stream().map(row -> Marks.of(List.of(row), LENGTH_OF_MARK)).toList();
	}

	/** Of the first entry that says the same as this only one, null when there is none. */
	Integer placeOf(Rows entry) {
		var at = all.indexOf(entry.all.getFirst());
		return at < 0 ? null : at;
	}

	Rows only(int row) {
		return new Rows(List.of(all.get(row)));
	}

	Rows with(int row, List<String> entry) {
		return new Rows(IntStream.range(0, size()).mapToObj(i -> i == row ? entry : all.get(i)).toList());
	}

	/** The entry that starts with this key, or none. */
	Rows under(String key) {
		return new Rows(all.stream().filter(row -> row.getFirst().equals(key)).toList());
	}

	Rows with(String key, Rows entry) {
		return new Rows(Stream.concat(all.stream().filter(row -> !row.getFirst().equals(key)), entry.all.stream()).toList());
	}
}
