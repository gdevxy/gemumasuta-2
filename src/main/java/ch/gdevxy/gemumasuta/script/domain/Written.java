package ch.gdevxy.gemumasuta.script.domain;

import ch.gdevxy.gemumasuta.shared.Inputs;
import ch.gdevxy.gemumasuta.shared.InvalidInputException;
import java.util.List;

/** Limits that hold for everything a game master writes in a script. */
final class Written {

	private static final int LINE = 300;
	private static final int TEXT = 10_000;

	private Written() {
	}

	static String line(String what, String value) {
		return Inputs.text(what, value, LINE);
	}

	static String requiredLine(String what, String value) {
		return Inputs.requiredText(what, value, LINE);
	}

	static String text(String what, String value) {
		return Inputs.text(what, value, TEXT);
	}

	static <T> List<T> list(String what, List<T> items, int most) {
		return Inputs.list(what, items, most);
	}

	static <T> T chosen(String what, T value) {
		if (value == null) {
			throw new InvalidInputException(what + " is missing");
		}
		return value;
	}
}
