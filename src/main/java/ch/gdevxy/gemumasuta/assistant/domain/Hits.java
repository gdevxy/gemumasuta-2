package ch.gdevxy.gemumasuta.assistant.domain;

import ch.gdevxy.gemumasuta.bookshelf.Bookshelf.Lookup;
import java.util.Locale;
import java.util.regex.Pattern;

/** Judges whether a search found what was asked for, or only something that sounds like it. */
public final class Hits {

	private static final int A_FEW = 3;
	private static final int LETTERS_THAT_TELL = 4;
	private static final Pattern BETWEEN_WORDS = Pattern.compile("[^\\p{L}\\p{N}]+");

	private Hits() {
	}

	/** All words were found as they are, and several times or below a heading with one of them. */
	public static boolean areEnough(Lookup found, String question) {
		return !found.loose() && found.meant() == null && !found.passages().isEmpty()
				&& (found.passages().size() >= A_FEW || isNamed(found.passages().getFirst().heading(), question));
	}

	private static boolean isNamed(String heading, String question) {
		var title = heading.toLowerCase(Locale.ROOT);
		return BETWEEN_WORDS.splitAsStream(question.toLowerCase(Locale.ROOT)).anyMatch(word -> word.length() >= LETTERS_THAT_TELL && title.contains(word));
	}
}
