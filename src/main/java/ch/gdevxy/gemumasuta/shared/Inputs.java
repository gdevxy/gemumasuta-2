package ch.gdevxy.gemumasuta.shared;

import java.util.List;
import java.util.Objects;

/**
 * Tidies what a game master wrote, before it becomes part of the domain. Lengths are measured after trimming.
 * {@code what} starts the message they read when it is refused, such as "The title".
 */
public final class Inputs {

	private Inputs() {
	}

	/** @return the trimmed text, empty when there is none */
	public static String text(String what, String text, int longest) {
		var tidy = text == null ? "" : text.replace("\0", "").strip();
		if (tidy.length() > longest) {
			throw new InvalidInputException(
					"%s is too long: %d characters, and %d is the most".formatted(what, tidy.length(), longest));
		}
		return tidy;
	}

	public static String requiredText(String what, String text, int longest) {
		var tidy = text(what, text, longest);
		if (tidy.isEmpty()) {
			throw new InvalidInputException(what + " is still empty");
		}
		return tidy;
	}

	/** @return an unmodifiable copy, empty when there is none. A missing entry is refused. */
	public static <T> List<T> list(String what, List<T> items, int most) {
		if (items == null) {
			return List.of();
		}
		if (items.size() > most) {
			throw new InvalidInputException("%s: %d is the most".formatted(what, most));
		}
		if (items.stream().anyMatch(Objects::isNull)) {
			throw new InvalidInputException(what + ": one of the entries is empty");
		}
		return List.copyOf(items);
	}
}
