package ch.gdevxy.gemumasuta.bookshelf.domain.layout;

import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;

/** One line of a column. It has several cells when wide gaps divide it. */
record Line(List<Segment> cells, Box box, float size, boolean bold) {

	private static final float SAME_LINE = 0.4f;
	private static final double MOSTLY = 0.95;

	static Line of(List<Segment> cells) {
		var sorted = cells.stream().sorted(Comparator.comparingDouble(cell -> cell.box().left())).toList();
		var words = sorted.stream().flatMap(cell -> cell.words().stream()).toList();
		int length = words.stream().mapToInt(Word::length).sum();
		int bold = words.stream().filter(Word::bold).mapToInt(Word::length).sum();
		return new Line(sorted, Box.around(sorted.stream().map(Segment::box).toList()), usualSize(words), bold >= MOSTLY * length);
	}

	/** From top to bottom. */
	static List<Line> linesOf(Iterable<Segment> column) {
		var segments = new ArrayList<Segment>();
		column.forEach(segments::add);
		segments.sort(Comparator.comparingDouble(Segment::baseline));
		var lines = new ArrayList<Line>();
		var row = new ArrayList<Segment>();
		for (var segment : segments) {
			if (!row.isEmpty() && segment.baseline() - row.getFirst().baseline() > SAME_LINE * smallest(row.getFirst(), segment)) {
				lines.add(of(List.copyOf(row)));
				row.clear();
			}
			row.add(segment);
		}
		if (!row.isEmpty()) {
			lines.add(of(List.copyOf(row)));
		}
		return lines;
	}

	private static float smallest(Segment one, Segment other) {
		return Math.min(one.words().getFirst().size(), other.words().getFirst().size());
	}

	private static float usualSize(List<Word> words) {
		Map<Float, Integer> letters = new HashMap<>();
		words.forEach(word -> letters.merge(BookStyle.rounded(word.size()), word.length(), Integer::sum));
		return letters.entrySet().stream().max(Map.Entry.<Float, Integer>comparingByValue().thenComparing(Map.Entry.comparingByKey())).orElseThrow().getKey();
	}

	List<Word> words() {
		return cells.stream().flatMap(cell -> cell.words().stream()).toList();
	}

	float baseline() {
		return cells.getFirst().baseline();
	}

	int length() {
		return cells.stream().mapToInt(Segment::length).sum();
	}

	String text() {
		return cells.stream().map(Segment::text).collect(Collectors.joining(" "));
	}
}
