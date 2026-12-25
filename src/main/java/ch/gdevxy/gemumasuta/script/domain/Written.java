package ch.gdevxy.gemumasuta.script.domain;

import ch.gdevxy.gemumasuta.shared.InvalidInputException;
import java.util.List;

/** Limits that hold for everything a game master writes in a script. */
final class Written {

	private static final int LINE = 300;
	private static final int TEXT = 10_000;

	private Written() {
	}

	static String line(String what, String value) {
		return limited(what, value, LINE).strip();
	}

	static String requiredLine(String what, String value) {
		var line = line(what, value);
		if (line.isEmpty()) {
			throw new InvalidInputException(what + " is missing.");
		}
		return line;
	}

	static String text(String what, String value) {
		return limited(what, value, TEXT);
	}

	static <T> List<T> list(String what, List<T> items, int most) {
		if (items == null) {
			return List.of();
		}
		if (items.size() > most) {
			throw new InvalidInputException("%s: at most %d are possible.".formatted(what, most));
		}
		if (items.stream().anyMatch(item -> item == null)) {
			throw new InvalidInputException(what + ": one entry is empty.");
		}
		return List.copyOf(items);
	}

	static <T> T chosen(String what, T value) {
		if (value == null) {
			throw new InvalidInputException(what + " is missing.");
		}
		return value;
	}

	private static String limited(String what, String value, int most) {
		if (value == null) {
			return "";
		}
		if (value.length() > most) {
			throw new InvalidInputException("%s is too long: at most %d characters are possible.".formatted(what, most));
		}
		return value.replace("\0", "");
	}
}
