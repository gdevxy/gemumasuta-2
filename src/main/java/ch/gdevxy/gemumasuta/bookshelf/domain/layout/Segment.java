package ch.gdevxy.gemumasuta.bookshelf.domain.layout;

import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import java.util.stream.Collectors;

/** Words that follow each other on one line without a wide gap: a line of a column, or a cell of a table. */
record Segment(List<Word> words, Box box) {

	private static final float WIDE_GAP = 1.2f;
	private static final float TOUCHING = 0.06f;
	private static final float SAME_ROW = 0.35f;
	private static final int SPACED_OUT = 4;

	Segment(List<Word> words) {
		this(List.copyOf(words), Box.around(words.stream().map(Word::box).toList()));
	}

	static List<Segment> of(List<Word> words) {
		var segments = new ArrayList<Segment>();
		for (var row : rows(words)) {
			var current = new ArrayList<Word>();
			for (var word : row) {
				if (!current.isEmpty() && word.box().left() - current.getLast().box().right() > WIDE_GAP * Math.min(word.size(), current.getLast().size())) {
					segments.add(new Segment(current));
					current.clear();
				}
				current.add(word);
			}
			segments.add(new Segment(current));
		}
		return segments;
	}

	/** Words that stand on the same line of the page, from left to right, whatever column they belong to. */
	static List<List<Word>> rows(List<Word> words) {
		var rows = new ArrayList<List<Word>>();
		for (var word : words.stream().sorted(Comparator.comparingDouble(Word::baseline)).toList()) {
			if (rows.isEmpty() || word.baseline() - rows.getLast().getFirst().baseline() > SAME_ROW * Math.min(word.size(), rows.getLast().getFirst().size())) {
				rows.add(new ArrayList<>());
			}
			rows.getLast().add(word);
		}
		rows.forEach(row -> row.sort(Comparator.comparingDouble(word -> word.box().left())));
		return rows;
	}

	float baseline() {
		return words.getFirst().baseline();
	}

	int length() {
		return words.stream().mapToInt(Word::length).sum() + words.size() - 1;
	}

	String text() {
		if (isSpacedOut()) {
			return words.stream().map(Word::text).collect(Collectors.joining());
		}
		var text = new StringBuilder();
		Word last = null;
		for (var word : words) {
			if (last != null && word.box().left() - last.box().right() > TOUCHING * word.size()) {
				text.append(' ');
			}
			text.append(word.text());
			last = word;
		}
		return text.toString();
	}

	/** Such as "C H A P T E R", where the gaps are decoration. */
	private boolean isSpacedOut() {
		return words.size() >= SPACED_OUT && words.stream().allMatch(word -> word.length() == 1 && Character.isLetter(word.text().charAt(0)));
	}
}
