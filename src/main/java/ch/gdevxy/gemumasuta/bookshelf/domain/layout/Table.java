package ch.gdevxy.gemumasuta.bookshelf.domain.layout;

import java.util.ArrayList;
import java.util.List;

/** Recognises lines whose cells stand below each other. */
record Table(int lines, Block.Grid grid) {

	private static final int FEWEST_ROWS = 3;
	private static final int MOST_LINES_WITHOUT_CELLS = 2;
	private static final float NARROWEST_GAP = 4;
	private static final float ALIGNED = 4;
	private static final double MOSTLY = 0.7;
	private static final double RARELY = 0.1;
	private static final float SAME_BLOCK = 2.6f;

	/** @return null when no table starts at this line */
	static Table at(List<Line> lines, int start) {
		int end = end(lines, start);
		var run = lines.subList(start, end);
		var full = run.stream().filter(line -> line.cells().size() > 1).toList();
		if (full.size() < FEWEST_ROWS) {
			return null;
		}
		var columns = columns(full);
		if (columns.size() < 2 || !isAligned(full, columns)) {
			return null;
		}
		return new Table(end - start, new Block.Grid(rows(run, columns), Box.around(run.stream().map(Line::box).toList())));
	}

	private static int end(List<Line> lines, int start) {
		int end = start;
		for (int at = start; at < lines.size() && at - end <= MOST_LINES_WITHOUT_CELLS; at++) {
			var line = lines.get(at);
			if (at > start && line.baseline() - lines.get(at - 1).baseline() > SAME_BLOCK * line.size()) {
				break;
			}
			if (line.cells().size() > 1) {
				end = at + 1;
			}
		}
		while (end > start && end < lines.size() && isRestOfRow(lines.get(end - 1), lines.get(end))) {
			end++;
		}
		return end;
	}

	/** The last row may go on below, in a column that is not the first. */
	private static boolean isRestOfRow(Line above, Line line) {
		return line.cells().size() == 1 && line.box().left() > above.box().left() + 2 * line.size()
				&& line.baseline() - above.baseline() < 1.5f * line.size() && line.bold() == above.bold();
	}

	private static List<Box> columns(List<Line> lines) {
		float left = (float) lines.stream().mapToDouble(line -> line.box().left()).min().orElseThrow();
		float right = (float) lines.stream().mapToDouble(line -> line.box().right()).max().orElseThrow();
		var covered = new int[(int) Math.ceil(right - left) + 1];
		lines.stream().flatMap(line -> line.cells().stream()).forEach(cell -> {
			for (int x = (int) (cell.box().left() - left); x < cell.box().right() - left && x < covered.length; x++) {
				covered[x]++;
			}
		});
		var columns = new ArrayList<Box>();
		int from = 0;
		int clear = 0;
		for (int x = 0; x < covered.length; x++) {
			clear = covered[x] <= RARELY * lines.size() ? clear + 1 : 0;
			if (clear == (int) NARROWEST_GAP && x - clear >= from) {
				columns.add(new Box(left + from, 0, left + x - clear + 1, 0));
			}
			if (clear >= NARROWEST_GAP) {
				from = x + 1;
			}
		}
		if (from < covered.length - 1) {
			columns.add(new Box(left + from, 0, right, 0));
		}
		return columns;
	}

	private static boolean isAligned(List<Line> lines, List<Box> columns) {
		int aligned = 0;
		int cells = 0;
		for (var column : columns) {
			var inside = lines.stream().flatMap(line -> line.cells().stream()).map(Segment::box).filter(cell -> column(columns, cell) == columns.indexOf(column)).toList();
			cells += inside.size();
			aligned += Math.max(together(inside.stream().map(Box::left).toList()), Math.max(together(inside.stream().map(Box::right).toList()),
					together(inside.stream().map(cell -> (cell.left() + cell.right()) / 2).toList())));
		}
		return aligned >= MOSTLY * cells;
	}

	private static int together(List<Float> places) {
		return places.stream().mapToInt(place -> (int) places.stream().filter(other -> Math.abs(other - place) <= ALIGNED).count()).max().orElse(0);
	}

	private static int column(List<Box> columns, Box cell) {
		int best = 0;
		float widest = Float.NEGATIVE_INFINITY;
		for (int column = 0; column < columns.size(); column++) {
			float shared = Math.min(cell.right(), columns.get(column).right()) - Math.max(cell.left(), columns.get(column).left());
			if (shared > widest) {
				widest = shared;
				best = column;
			}
		}
		return best;
	}

	private static List<List<String>> rows(List<Line> lines, List<Box> columns) {
		var rows = new ArrayList<List<String>>();
		for (var line : lines) {
			var row = new ArrayList<>(columns.stream().map(_ -> "").toList());
			if (runsAcross(line, columns)) {
				row.set(0, line.text());
				rows.add(row);
				continue;
			}
			line.cells().forEach(cell -> row.set(column(columns, cell.box()), joined(row.get(column(columns, cell.box())), cell.text())));
			if (!rows.isEmpty() && continues(row)) {
				var above = rows.getLast();
				for (int column = 0; column < row.size(); column++) {
					above.set(column, joined(above.get(column), row.get(column)));
				}
			} else {
				rows.add(row);
			}
		}
		return rows.stream().map(List::copyOf).toList();
	}

	/** Such as a line that names the rows below it. */
	private static boolean runsAcross(Line line, List<Box> columns) {
		var box = line.box();
		return line.cells().size() == 1
				&& columns.stream().filter(column -> Math.min(box.right(), column.right()) - Math.max(box.left(), column.left()) > ALIGNED).count() > 1;
	}

	private static boolean continues(List<String> row) {
		var first = row.getFirst();
		boolean alone = row.stream().skip(1).allMatch(String::isEmpty);
		return first.isEmpty() || alone && (Character.isLowerCase(first.charAt(0)) || first.charAt(0) == '(');
	}

	private static String joined(String above, String below) {
		if (above.isEmpty() || below.isEmpty()) {
			return above + below;
		}
		return Hyphens.isDivided(above, below) && !Character.isDigit(above.charAt(above.length() - 2))
				? above.substring(0, above.length() - 1) + below
				: above + " " + below;
	}
}
