package ch.gdevxy.gemumasuta.assistant.domain.repair;

import java.util.List;
import java.util.Objects;
import java.util.function.Function;
import java.util.stream.Stream;

/** Makes generated text fit to be read aloud and stored. */
public final class Clean {

	public static final int NAME = 80;
	public static final int SHORT = 300;
	public static final int LONG = 1500;

	private static final String DASH = "[\\u2014\\u2015]|(?<=\\s)\\u2013(?=\\s)";

	private Clean() {
	}

	public static String text(String raw, int longest) {
		if (raw == null) {
			return "";
		}
		String text = raw.replace("*", "")
				.replaceAll("(?m)^\\s*(?:" + DASH + ")\\s*", "- ")
				.replaceAll("\\s*(?:" + DASH + ")(?=\\s*(?:[\"'\\u2019\\u201D\\u00BB)]|$))", "...")
				.replaceAll("\\s*(?:" + DASH + ")\\s*(?=[.,;:!?])", "")
				.replaceAll("\\s*(?:" + DASH + ")\\s*", ", ")
				.replace('\u2013', '-')
				.strip();
		return text.length() <= longest ? text : shortened(text, longest);
	}

	/** Words somebody says, without quotation marks around the whole of it. */
	public static String spoken(String raw, int longest) {
		return text(raw, longest).replaceFirst("^[\"\u201C\u00AB]\\s*([^\"\u201C\u201D\u00AB\u00BB]*?)\\s*[\"\u201D\u00BB]$", "$1");
	}

	/** Ends after a whole sentence when it can, because half a sentence cannot be read aloud. */
	private static String shortened(String text, int longest) {
		String start = text.substring(0, longest);
		int sentence = Math.max(start.lastIndexOf(". "), Math.max(start.lastIndexOf("! "), start.lastIndexOf("? ")));
		if (sentence > 0) {
			return start.substring(0, sentence + 1);
		}
		int word = start.lastIndexOf(' ');
		return word > 0 ? start.substring(0, word) : start;
	}

	public static List<String> texts(List<String> raw, int most, int longest) {
		return list(raw, most, text -> blankToNull(text(text, longest)));
	}

	/** @param repair answers null for what is beyond repair */
	public static <A, B> List<B> list(List<A> raw, int most, Function<A, B> repair) {
		return Stream.ofNullable(raw).flatMap(List::stream).filter(Objects::nonNull).map(repair).filter(Objects::nonNull).limit(most).toList();
	}

	private static String blankToNull(String text) {
		return text.isBlank() ? null : text;
	}
}
