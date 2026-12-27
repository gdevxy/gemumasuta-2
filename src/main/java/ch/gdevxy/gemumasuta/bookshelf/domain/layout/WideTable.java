package ch.gdevxy.gemumasuta.bookshelf.domain.layout;

import java.util.Comparator;
import java.util.List;

/** Finds a table that runs across both columns of text, whose cells would otherwise be read as two halves. */
final class WideTable {

	private static final int FEWEST_ROWS = 5;
	private static final int FEWEST_CELLS = 4;
	private static final int MOST_ROWS_BETWEEN = 1;
	private static final float NEXT_ROW = 2;

	private WideTable() {
	}

	/** @return its words from top to bottom, or none */
	static List<Word> in(List<Word> words, float gutter) {
		var rows = Segment.rows(words).stream().map(Segment::of).toList();
		int start = 0;
		while (start < rows.size()) {
			int end = end(rows, start);
			var run = rows.subList(start, end);
			if (run.stream().filter(WideTable::isDivided).count() >= FEWEST_ROWS && !goesOnBesideText(rows, start, end, gutter)) {
				return run.stream().flatMap(List::stream).flatMap(segment -> segment.words().stream()).sorted(Comparator.comparingDouble(Word::baseline)).toList();
			}
			start = Math.max(end, start + 1);
		}
		return List.of();
	}

	private static int end(List<List<Segment>> rows, int start) {
		int end = start;
		for (int row = start; row < rows.size() && row - end <= MOST_ROWS_BETWEEN; row++) {
			if (isDivided(rows.get(row))) {
				end = row + 1;
			}
		}
		return end;
	}

	private static boolean isDivided(List<Segment> row) {
		return row.size() >= FEWEST_CELLS;
	}

	/** Two tables side by side seldom begin and end together, and then one of them goes on alone. */
	private static boolean goesOnBesideText(List<List<Segment>> rows, int start, int end, float gutter) {
		return start > 0 && isHalf(rows.get(start - 1), rows.get(start), gutter) || end < rows.size() && isHalf(rows.get(end), rows.get(end - 1), gutter);
	}

	private static boolean isHalf(List<Segment> row, List<Segment> neighbour, float gutter) {
		long left = row.stream().filter(segment -> segment.box().left() < gutter).count();
		float distance = Math.abs(row.getFirst().baseline() - neighbour.getFirst().baseline());
		return distance < NEXT_ROW * neighbour.getFirst().words().getFirst().size() && (left > 1 || row.size() - left > 1);
	}
}
