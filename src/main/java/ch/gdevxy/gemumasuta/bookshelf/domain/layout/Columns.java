package ch.gdevxy.gemumasuta.bookshelf.domain.layout;

import java.util.ArrayList;
import java.util.Arrays;
import java.util.Comparator;
import java.util.List;
import java.util.TreeSet;

/**
 * Cuts a page into parts that are read one after the other.
 * Text that runs across the columns divides them: what is above it is read before what is below it.
 */
final class Columns {

	private static final float NARROWEST_GUTTER = 7;
	private static final float NARROWEST_COLUMN = 0.2f;
	private static final double RARELY_CROSSED = 0.25;
	private static final int FEWEST_ROWS = 5;
	private static final int PROSE = 16;
	private static final int DEEPEST = 4;
	private static final int GAPS_TRIED = 6;

	private Columns() {
	}

	/** @return the segments of each part, in the order in which they are read */
	static List<List<Segment>> of(List<Word> words) {
		var parts = new ArrayList<List<Segment>>();
		if (!words.isEmpty()) {
			divide(words, 0, parts);
		}
		return parts;
	}

	private static void divide(List<Word> words, int depth, List<List<Segment>> parts) {
		var gutters = gutters(words);
		if (!gutters.isEmpty()) {
			var table = WideTable.in(words, gutters.getFirst().middle());
			if (table.isEmpty()) {
				readByColumn(words, gutters, parts);
			} else {
				float top = table.getFirst().baseline();
				float bottom = table.getLast().baseline();
				var rest = words.stream().filter(word -> !table.contains(word)).toList();
				readByColumn(rest.stream().filter(word -> word.baseline() < top).toList(), gutters, parts);
				parts.add(Segment.of(table));
				readByColumn(rest.stream().filter(word -> word.baseline() >= bottom).toList(), gutters, parts);
			}
			return;
		}
		for (float cut : depth < DEEPEST ? gaps(words) : List.<Float>of()) {
			var above = words.stream().filter(word -> word.baseline() < cut).toList();
			var below = words.stream().filter(word -> word.baseline() >= cut).toList();
			if (!gutters(above).isEmpty() || !gutters(below).isEmpty()) {
				divide(above, depth + 1, parts);
				divide(below, depth + 1, parts);
				return;
			}
		}
		parts.add(Segment.of(words));
	}

	/** The widest gaps between rows, from top to bottom. */
	private static List<Float> gaps(List<Word> words) {
		var rows = Segment.rows(words);
		record Gap(float middle, float height) {
		}
		var gaps = new ArrayList<Gap>();
		for (int row = 1; row < rows.size(); row++) {
			float bottom = Box.around(rows.get(row - 1).stream().map(Word::box).toList()).bottom();
			float top = Box.around(rows.get(row).stream().map(Word::box).toList()).top();
			gaps.add(new Gap(rows.get(row).getFirst().baseline() - 0.01f, top - bottom));
		}
		return gaps.stream().filter(gap -> gap.height() > 0).sorted(Comparator.comparingDouble(Gap::height).reversed()).limit(GAPS_TRIED)
				.map(Gap::middle).sorted().toList();
	}

	private static void readByColumn(List<Word> words, List<Gutter> gutters, List<List<Segment>> parts) {
		var segments = Segment.of(words).stream().flatMap(segment -> cut(segment, gutters).stream()).toList();
		var across = segments.stream().filter(segment -> gutters.stream().anyMatch(gutter -> gutter.isCrossedBy(segment.box())))
				.sorted(Comparator.comparingDouble(Segment::baseline)).toList();
		var rest = new ArrayList<>(segments);
		rest.removeAll(across);
		int next = 0;
		while (next < across.size()) {
			float line = across.get(next).baseline();
			readColumns(takeAbove(rest, line), gutters, parts);
			var together = new ArrayList<Segment>();
			do {
				together.add(across.get(next));
				next++;
			} while (next < across.size() && nothingBetween(rest, together.getLast(), across.get(next)));
			float last = together.getLast().baseline();
			together.addAll(takeAbove(rest, last + 0.5f));
			parts.add(together);
		}
		readColumns(rest, gutters, parts);
	}

	private static boolean nothingBetween(List<Segment> rest, Segment above, Segment below) {
		return rest.stream().noneMatch(segment -> segment.baseline() > above.baseline() + 0.5f && segment.baseline() < below.baseline() - 0.5f);
	}

	private static List<Segment> takeAbove(List<Segment> rest, float line) {
		var above = rest.stream().filter(segment -> segment.baseline() < line).toList();
		rest.removeAll(above);
		return above;
	}

	private static void readColumns(List<Segment> segments, List<Gutter> gutters, List<List<Segment>> parts) {
		for (int column = 0; column <= gutters.size(); column++) {
			float from = column == 0 ? Float.NEGATIVE_INFINITY : gutters.get(column - 1).middle();
			float to = column == gutters.size() ? Float.POSITIVE_INFINITY : gutters.get(column).middle();
			var part = segments.stream().filter(segment -> middle(segment.box()) >= from && middle(segment.box()) < to).toList();
			if (!part.isEmpty()) {
				parts.add(part);
			}
		}
	}

	private static float middle(Box box) {
		return (box.left() + box.right()) / 2;
	}

	private static List<Segment> cut(Segment segment, List<Gutter> gutters) {
		var pieces = new ArrayList<List<Word>>(List.of(new ArrayList<>()));
		for (var word : segment.words()) {
			var piece = pieces.getLast();
			if (!piece.isEmpty() && gutters.stream().anyMatch(gutter -> gutter.divides(piece.getLast().box(), word.box()))) {
				pieces.add(new ArrayList<>());
			}
			pieces.getLast().add(word);
		}
		return pieces.stream().map(Segment::new).toList();
	}

	private static List<Gutter> gutters(List<Word> words) {
		if (words.isEmpty()) {
			return List.of();
		}
		var page = Box.around(words.stream().map(Word::box).toList());
		var rows = Segment.rows(words);
		if (rows.size() < FEWEST_ROWS) {
			return List.of();
		}
		var crossed = crossings(rows, page);
		var sorted = Arrays.stream(crossed).sorted().toArray();
		double rarely = RARELY_CROSSED * sorted[sorted.length * 3 / 4];
		var gutters = new ArrayList<Gutter>();
		int start = -1;
		for (int x = 0; x <= crossed.length; x++) {
			boolean clear = x < crossed.length && crossed[x] <= rarely;
			if (clear && start < 0) {
				start = x;
			} else if (!clear && start >= 0) {
				if (x - start >= NARROWEST_GUTTER) {
					gutters.add(new Gutter(page.left() + start, page.left() + x));
				}
				start = -1;
			}
		}
		return betweenProse(words, page, gutters);
	}

	/** Narrow columns and short entries belong to a table, which is read row by row. */
	private static List<Gutter> betweenProse(List<Word> words, Box page, List<Gutter> candidates) {
		var kept = new ArrayList<Gutter>();
		float from = page.left();
		for (int candidate = 0; candidate < candidates.size(); candidate++) {
			var gutter = candidates.get(candidate);
			float to = candidate + 1 < candidates.size() ? candidates.get(candidate + 1).left() : page.right();
			boolean wide = gutter.left() - from >= NARROWEST_COLUMN * page.width() && page.right() - gutter.right() >= NARROWEST_COLUMN * page.width();
			if (wide && isProse(words, from, gutter.left()) && (isProse(words, gutter.right(), to) || isProse(words, gutter.right(), page.right()))) {
				kept.add(gutter);
				from = gutter.right();
			}
		}
		return kept;
	}

	private static boolean isProse(List<Word> words, float from, float to) {
		var inside = words.stream().filter(word -> word.box().left() >= from - 1 && word.box().right() <= to + 1).toList();
		var rows = Segment.rows(inside).stream().map(Segment::of).toList();
		var lengths = rows.stream().mapToInt(row -> row.stream().mapToInt(Segment::length).sum()).sorted().toArray();
		long undivided = rows.stream().filter(row -> row.size() == 1).count();
		return lengths.length >= FEWEST_ROWS && lengths[lengths.length / 2] >= PROSE && 2 * undivided >= lengths.length;
	}

	private static int[] crossings(List<List<Word>> rows, Box page) {
		var crossed = new int[Math.max(1, (int) Math.ceil(page.width()))];
		for (var row : rows) {
			var covered = new TreeSet<Integer>();
			for (var word : row) {
				int to = Math.min(crossed.length, (int) Math.ceil(word.box().right() - page.left()));
				for (int x = Math.max(0, (int) (word.box().left() - page.left())); x < to; x++) {
					covered.add(x);
				}
			}
			covered.forEach(x -> crossed[x]++);
		}
		return crossed;
	}

	private record Gutter(float left, float right) {

		float middle() {
			return (left + right) / 2;
		}

		boolean isCrossedBy(Box box) {
			return box.left() < left && box.right() > right;
		}

		boolean divides(Box before, Box after) {
			return before.right() <= middle() && after.left() >= middle();
		}
	}
}
