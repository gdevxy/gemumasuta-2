package ch.gdevxy.gemumasuta.bookshelf.domain.layout;

import java.util.Locale;
import java.util.regex.Pattern;

/**
 * @param rank higher for what stands above others
 * @param creature it names a creature whose description may go on
 */
public record Heading(String text, int rank, boolean creature) {

	private static final int LONGEST = 160;

	private static final Pattern MIXED = Pattern.compile("\\p{Ll}\\p{Lu}");

	public Heading {
		text = MIXED.matcher(text).results().count() > 1 ? sentence(text) : text;
		text = text.length() > LONGEST ? text.substring(0, LONGEST) : text;
	}

	public Heading(String text, int rank) {
		this(text, rank, false);
	}

	Heading ofCreature() {
		return new Heading(text, rank, true);
	}

	Heading ofAnything() {
		return new Heading(text, rank);
	}

	/** Some fonts print small capitals for letters that are stored in the wrong case. */
	private static String sentence(String text) {
		return text.substring(0, 1).toUpperCase(Locale.ROOT) + text.substring(1).toLowerCase(Locale.ROOT);
	}

	static int rank(float size, boolean bold) {
		return Math.round(size * 2) * 2 + (bold ? 1 : 0);
	}
}
