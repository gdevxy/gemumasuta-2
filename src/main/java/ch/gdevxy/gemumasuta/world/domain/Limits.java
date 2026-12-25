package ch.gdevxy.gemumasuta.world.domain;

import ch.gdevxy.gemumasuta.shared.InvalidInputException;
import java.util.List;
import java.util.Objects;

final class Limits {

	static final int NAME = 200;
	static final int LONG_TEXT = 5000;

	private Limits() {
	}

	static String text(String what, String text, int longest) {
		var tidy = text == null ? "" : text.replace("\0", "").strip();
		if (tidy.length() > longest) {
			throw new InvalidInputException(
					"%s is too long: %d characters, and %d is the most".formatted(what, tidy.length(), longest));
		}
		return tidy;
	}

	static String requiredText(String what, String text, int longest) {
		var tidy = text(what, text, longest);
		if (tidy.isEmpty()) {
			throw new InvalidInputException(what + " is still empty");
		}
		return tidy;
	}

	static <T> List<T> list(String what, List<T> items, int most) {
		if (items == null) {
			return List.of();
		}
		room(what, items.size(), most);
		if (items.stream().anyMatch(Objects::isNull)) {
			throw new InvalidInputException(what + ": one of the entries is missing");
		}
		return List.copyOf(items);
	}

	static void room(String what, int count, int most) {
		if (count > most) {
			throw new InvalidInputException("%s: %d is the most".formatted(what, most));
		}
	}
}
