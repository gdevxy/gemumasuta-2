package ch.gdevxy.gemumasuta.bookshelf.domain.layout;

import java.util.HashSet;
import java.util.List;
import java.util.Locale;
import java.util.Set;

/** Puts words together again that were divided at the end of a line. Learns from the book which words have a hyphen of their own. */
final class Hyphens {

	private static final int MOST_KNOWN = 100_000;

	private final Set<String> known = new HashSet<>();

	void learn(List<Word> words) {
		if (known.size() < MOST_KNOWN) {
			words.forEach(word -> known.add(bare(word.text())));
		}
	}

	static boolean isDivided(String end, String start) {
		int length = end.length();
		return length > 1 && isHyphen(end.charAt(length - 1)) && Character.isLetterOrDigit(end.charAt(length - 2)) && Character.isLowerCase(start.charAt(0));
	}

	/** @param end a word with a hyphen at its end, and {@code start} what follows on the next line */
	String join(String end, String start) {
		var first = end.substring(0, end.length() - 1);
		var whole = first + start;
		var hyphenated = first + "-" + start;
		boolean ownHyphen = Character.isDigit(first.charAt(first.length() - 1)) || first.contains("-")
				|| known.contains(bare(hyphenated)) && !known.contains(bare(whole));
		return end.charAt(end.length() - 1) != '\u00AD' && ownHyphen ? hyphenated : whole;
	}

	private static boolean isHyphen(char letter) {
		return letter == '-' || letter == '\u2010' || letter == '\u00AD';
	}

	private static String bare(String word) {
		return word.toLowerCase(Locale.ROOT).replaceAll("^[^\\p{L}\\p{N}]+|[^\\p{L}\\p{N}]+$", "");
	}
}
