package ch.gdevxy.gemumasuta.ruleset.domain;

import ch.gdevxy.gemumasuta.ruleset.GameSystem;
import ch.gdevxy.gemumasuta.ruleset.GameSystem.SheetField;
import ch.gdevxy.gemumasuta.shared.InvalidInputException;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.function.Function;
import java.util.stream.Collectors;

public class SheetCheck {

	private static final int LONGEST_TEXT = 500;

	private final String game;
	private final Map<String, SheetField> fields;

	public SheetCheck(GameSystem system) {
		game = system.name();
		fields = system.sheet().stream().flatMap(section -> section.fields().stream())
				.collect(Collectors.toMap(SheetField::key, Function.identity()));
	}

	public Map<String, String> check(Sheet sheet) {
		var checked = new LinkedHashMap<String, String>();
		sheet.values().keySet().forEach(key ->
				sheet.text(key).ifPresent(value -> checked.put(key, check(field(key), value))));
		return checked;
	}

	private SheetField field(String key) {
		var field = fields.get(key);
		if (field == null) {
			throw new InvalidInputException("A %s sheet has no \"%s\"".formatted(game, key));
		}
		return field;
	}

	private static String check(SheetField field, String value) {
		return switch (field.kind()) {
			case NUMBER -> number(field, value);
			case CHOICE -> choice(field, value);
			case TEXT -> text(field, value);
		};
	}

	private static String number(SheetField field, String value) {
		if (!Sheet.isNumber(value)) {
			throw new InvalidInputException("%s must be a whole number from 0 to 99".formatted(field.label()));
		}
		return String.valueOf(Integer.parseInt(value));
	}

	private static String choice(SheetField field, String value) {
		return field.options().stream().filter(value::equalsIgnoreCase).findFirst()
				.orElseThrow(() -> new InvalidInputException(
						"%s must be one of: %s".formatted(field.label(), String.join(", ", field.options()))));
	}

	private static String text(SheetField field, String value) {
		if (value.length() > LONGEST_TEXT) {
			throw new InvalidInputException("%s can have at most %d characters".formatted(field.label(), LONGEST_TEXT));
		}
		return value;
	}
}
