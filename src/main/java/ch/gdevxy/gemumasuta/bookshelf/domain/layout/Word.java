package ch.gdevxy.gemumasuta.bookshelf.domain.layout;

import java.util.ArrayList;
import java.util.List;

record Word(String text, Box box, float baseline, float size, boolean bold) {

	private static final float SAME_WORD = 0.18f;
	private static final float OVERLAP = 0.6f;
	private static final float SAME_LINE = 0.2f;
	private static final float RISE = 0.78f;
	private static final float FALL = 0.22f;

	/** In the order in which the file prints them, which is more reliable than their places when columns are close. */
	static List<Word> of(List<Glyph> glyphs) {
		var words = new ArrayList<Word>();
		var letters = new ArrayList<Glyph>();
		for (var glyph : glyphs) {
			if (glyph.isBlank() || !letters.isEmpty() && !continues(letters.getLast(), glyph)) {
				finish(letters, words);
			}
			if (!glyph.isBlank()) {
				letters.add(glyph);
			}
		}
		finish(letters, words);
		return words;
	}

	private static boolean continues(Glyph last, Glyph next) {
		float size = Math.max(last.size(), next.size());
		float gap = next.left() - last.right();
		return Math.abs(next.baseline() - last.baseline()) <= SAME_LINE * size && gap < SAME_WORD * size && gap > -OVERLAP * size;
	}

	private static void finish(List<Glyph> letters, List<Word> words) {
		if (letters.isEmpty()) {
			return;
		}
		var text = new StringBuilder();
		letters.forEach(letter -> text.append(letter.text()));
		float size = (float) letters.stream().mapToDouble(Glyph::size).max().orElseThrow();
		float baseline = letters.getFirst().baseline();
		long bold = letters.stream().filter(Glyph::bold).count();
		words.add(new Word(text.toString(),
				new Box(letters.getFirst().left(), baseline - RISE * size, letters.getLast().right(), baseline + FALL * size),
				baseline, size, 2 * bold > letters.size()));
		letters.clear();
	}

	int length() {
		return text.length();
	}
}
