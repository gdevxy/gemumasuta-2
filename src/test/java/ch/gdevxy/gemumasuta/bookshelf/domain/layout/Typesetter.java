package ch.gdevxy.gemumasuta.bookshelf.domain.layout;

import java.util.ArrayList;
import java.util.List;
import java.util.Optional;
import java.util.function.IntFunction;

/** Prints letters that are all half as wide as they are high. */
final class Typesetter {

	static final float WIDTH = 600;
	static final float HEIGHT = 800;
	static final IntFunction<Optional<BookStyle.Sample>> ALONE = _ -> Optional.empty();

	private final List<Glyph> glyphs = new ArrayList<>();

	Typesetter print(float left, float baseline, float size, boolean bold, String text) {
		for (int at = 0; at < text.length(); at++) {
			glyphs.add(new Glyph(text.substring(at, at + 1), left + at * size / 2, baseline, size / 2, size, bold));
		}
		return this;
	}

	Typesetter text(float left, float baseline, String... lines) {
		for (int line = 0; line < lines.length; line++) {
			print(left, baseline + 12 * line, 10, false, lines[line]);
		}
		return this;
	}

	Typesetter title(float left, float baseline, String text) {
		return print(left, baseline, 18, true, text);
	}

	Typesetter bold(float left, float baseline, String text) {
		return print(left, baseline, 10, true, text);
	}

	BookStyle.Sample page(int number) {
		return new BookStyle.Sample(number, HEIGHT, List.copyOf(glyphs));
	}
}
