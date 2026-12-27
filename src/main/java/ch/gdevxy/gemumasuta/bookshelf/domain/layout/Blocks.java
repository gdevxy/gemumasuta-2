package ch.gdevxy.gemumasuta.bookshelf.domain.layout;

import java.util.ArrayList;
import java.util.IdentityHashMap;
import java.util.List;
import java.util.Map;
import java.util.regex.Pattern;

/** Turns the lines of a page into headings, paragraphs and tables. */
final class Blocks {

	private static final float ENLARGED = 1.15f;
	private static final float SMALLER = 0.95f;
	private static final int LONGEST_TITLE = 120;
	private static final int LONGEST_BOLD_TITLE = 70;
	private static final int MOST_TITLE_LINES = 3;
	private static final int LONGEST_LARGE_TEXT = 160;
	private static final float NEW_PARAGRAPH = 1.75f;
	private static final float SAME_TITLE = 1.6f;
	private static final float INDENTED = 0.7f;
	private static final float DROP_CAP = 2.2f;
	private static final Pattern LEADERS = Pattern.compile("(?:\\s?[.\u2026_\u00B7]){4,}");

	private final float bodySize;
	private final Hyphens hyphens;
	private final List<Block> blocks = new ArrayList<>();
	private final List<Line> paragraph = new ArrayList<>();
	private final Map<Word, String> joined = new IdentityHashMap<>();

	Blocks(float bodySize, Hyphens hyphens) {
		this.bodySize = bodySize;
		this.hyphens = hyphens;
	}

	/** @param parts of the page, in the order in which they are read */
	List<Block> of(List<List<Segment>> parts) {
		for (var part : parts) {
			read(withoutDropCap(Line.linesOf(part)));
		}
		finishParagraph();
		return blocks;
	}

	/** @return whole words for the halves that stand at the end of one line and the beginning of the next */
	Map<Word, String> joined() {
		return joined;
	}

	private void read(List<Line> lines) {
		int at = 0;
		while (at < lines.size()) {
			var table = lines.get(at).cells().size() > 1 ? Table.at(lines, at) : null;
			int title = table == null ? titleLines(lines, at) : 0;
			if (table != null) {
				finishParagraph();
				blocks.add(table.grid());
				at += table.lines();
			} else if (title > 0) {
				finishParagraph();
				blocks.add(title(lines.subList(at, at + title)));
				at += title;
			} else {
				if (startsParagraph(lines, at)) {
					finishParagraph();
				}
				paragraph.add(lines.get(at));
				at++;
			}
		}
	}

	private Block.Title title(List<Line> lines) {
		var first = lines.getFirst();
		return new Block.Title(new Heading(textOf(lines), Heading.rank(first.size(), first.bold())), isEnlarged(first), Box.around(lines.stream().map(Line::box).toList()));
	}

	/** @return how many lines the heading has that starts here, or 0 */
	private int titleLines(List<Line> lines, int start) {
		if (!isTitle(lines.get(start))) {
			return 0;
		}
		int end = start + 1;
		int length = lines.get(start).length();
		while (end < lines.size() && isSameTitle(lines.get(end - 1), lines.get(end))) {
			length += lines.get(end).length();
			end++;
		}
		return end - start > MOST_TITLE_LINES || length > LONGEST_LARGE_TEXT ? 0 : end - start;
	}

	private static boolean isSameTitle(Line above, Line line) {
		return line.size() == above.size() && line.bold() == above.bold() && line.cells().size() == 1
				&& line.baseline() - above.baseline() < SAME_TITLE * line.size();
	}

	private boolean isEnlarged(Line line) {
		return line.size() >= ENLARGED * bodySize;
	}

	private boolean isTitle(Line line) {
		var text = line.text();
		if (line.cells().size() > 1 || line.length() < 2 || text.chars().filter(Character::isLetter).count() < 2) {
			return false;
		}
		if (isEnlarged(line)) {
			return line.length() <= LONGEST_TITLE;
		}
		return line.bold() && line.size() >= SMALLER * bodySize && line.length() <= LONGEST_BOLD_TITLE
				&& !Character.isLowerCase(text.charAt(0)) && ".,;:".indexOf(text.charAt(text.length() - 1)) < 0;
	}

	private boolean startsParagraph(List<Line> lines, int at) {
		if (paragraph.isEmpty()) {
			return false;
		}
		var line = lines.get(at);
		var above = paragraph.getLast();
		if (Hyphens.isDivided(above.words().getLast().text(), line.text())) {
			return false;
		}
		if (at == 0) {
			return endsSentence(above) || !Character.isLowerCase(line.text().charAt(0));
		}
		return line.baseline() - above.baseline() > NEW_PARAGRAPH * line.size()
				|| line.box().left() - above.box().left() > INDENTED * line.size() && endsSentence(above)
				|| line.words().getFirst().bold() && !above.words().getLast().bold() && !Character.isLowerCase(line.text().charAt(0));
	}

	private static boolean endsSentence(Line line) {
		var text = line.text();
		return ".!?:)\u201D\"".indexOf(text.charAt(text.length() - 1)) >= 0;
	}

	private void finishParagraph() {
		if (!paragraph.isEmpty()) {
			blocks.add(new Block.Paragraph(textOf(paragraph), Box.around(paragraph.stream().map(Line::box).toList())));
			paragraph.clear();
		}
	}

	private String textOf(List<Line> lines) {
		var text = new StringBuilder();
		Word last = null;
		for (var line : lines) {
			var words = line.words();
			var next = line.text();
			if (last != null && Hyphens.isDivided(last.text(), words.getFirst().text())) {
				var whole = hyphens.join(last.text(), words.getFirst().text());
				joined.put(last, whole);
				joined.put(words.getFirst(), whole);
				text.setLength(text.length() - last.length());
				text.append(whole).append(next.substring(words.getFirst().length()));
			} else {
				text.append(text.isEmpty() ? "" : " ").append(next);
			}
			last = words.getLast();
		}
		return LEADERS.matcher(text).replaceAll(" \u2026");
	}

	/** An ornamental first letter stands several lines tall beside its text. */
	private List<Line> withoutDropCap(List<Line> lines) {
		for (int at = 0; at < lines.size(); at++) {
			var first = lines.get(at).words().getFirst();
			if (first.length() == 1 && Character.isLetter(first.text().charAt(0)) && first.size() > DROP_CAP * bodySize) {
				return giveBack(first, lines, at);
			}
		}
		return lines;
	}

	private static List<Line> giveBack(Word cap, List<Line> lines, int at) {
		var result = new ArrayList<Line>();
		var letter = cap;
		for (int index = 0; index < lines.size(); index++) {
			var words = new ArrayList<>(lines.get(index).words());
			if (index == at) {
				words.remove(cap);
			}
			if (letter != null && !words.isEmpty() && words.getFirst().box().bottom() > cap.box().top() && words.getFirst().box().left() >= cap.box().left()
					&& words.getFirst().size() < cap.size()) {
				var begun = words.getFirst();
				words.set(0, new Word(cap.text() + begun.text(), cap.box().and(begun.box()), begun.baseline(), begun.size(), begun.bold()));
				letter = null;
			}
			if (!words.isEmpty()) {
				result.add(Line.of(Segment.of(words)));
			}
		}
		return letter == null ? result : lines;
	}
}
