package ch.gdevxy.gemumasuta.play.domain;

import ch.gdevxy.gemumasuta.shared.InvalidInputException;

/** Text that arrives while playing. */
final class Typed {

	private Typed() {
	}

	static String text(String what, String value, int most) {
		if (value == null) {
			return "";
		}
		if (value.length() > most) {
			throw new InvalidInputException("%s is too long: at most %d characters are possible.".formatted(what, most));
		}
		return value.replace("\0", "").strip();
	}

	static String requiredText(String what, String value, int most) {
		var text = text(what, value, most);
		if (text.isEmpty()) {
			throw new InvalidInputException(what + " is missing.");
		}
		return text;
	}

	static String sentence(String text) {
		return text.isEmpty() || ".!?\"'”’»…".indexOf(text.charAt(text.length() - 1)) >= 0 ? text : text + ".";
	}
}
