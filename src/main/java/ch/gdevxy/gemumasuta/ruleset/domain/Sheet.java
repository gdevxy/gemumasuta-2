package ch.gdevxy.gemumasuta.ruleset.domain;

import java.util.Map;
import java.util.Optional;

/** The values written for one person. Reading never fails, so an unfinished sheet can still fight. */
public record Sheet(Map<String, String> values) {

	private static final String WHOLE_NUMBER = "-?\\d{1,3}";

	public Sheet {
		values = values == null ? Map.of() : values;
	}

	Optional<String> text(String key) {
		return Optional.ofNullable(values.get(key)).map(value -> value.replace("\0", "").strip()).filter(value -> !value.isEmpty());
	}

	int number(String key, int fallback) {
		return text(key).filter(Sheet::isNumber).map(Integer::parseInt).orElse(fallback);
	}

	static String signed(int number) {
		return number < 0 ? String.valueOf(number) : "+" + number;
	}

	static boolean isNumber(String value) {
		return value.matches(WHOLE_NUMBER);
	}
}
