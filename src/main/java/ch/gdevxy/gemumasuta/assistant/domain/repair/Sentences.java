package ch.gdevxy.gemumasuta.assistant.domain.repair;

import java.util.function.Predicate;
import java.util.regex.Pattern;
import java.util.stream.Collectors;

final class Sentences {

	private static final Pattern END = Pattern.compile("(?<=[.!?][\"\u201D\u00BB)]?)\\s+(?=[\\p{Lu}\\p{N}\"\u201C\u00AB(\u00BF\u00A1])");

	private Sentences() {
	}

	/** The text without the sentences that fail. */
	static String kept(String text, Predicate<String> holds) {
		return holds.test(text) ? text : END.splitAsStream(text).filter(holds).collect(Collectors.joining(" "));
	}
}
