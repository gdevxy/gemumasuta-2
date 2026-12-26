package ch.gdevxy.gemumasuta.assistant.domain.repair;

import ch.gdevxy.gemumasuta.assistant.domain.answer.Answers.SheetValue;
import ch.gdevxy.gemumasuta.ruleset.GameSystem;
import ch.gdevxy.gemumasuta.ruleset.GameSystem.FieldKind;
import ch.gdevxy.gemumasuta.ruleset.GameSystem.SheetField;
import ch.gdevxy.gemumasuta.ruleset.Rulesets;
import ch.gdevxy.gemumasuta.shared.InvalidInputException;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/** Keeps the part of a generated sheet that the game accepts. */
final class SheetRepair {

	private static final Pattern NUMBER = Pattern.compile("-?\\d{1,4}");

	private final Rulesets rulesets;
	private final GameSystem game;

	SheetRepair(Rulesets rulesets, GameSystem game) {
		this.rulesets = rulesets;
		this.game = game;
	}

	Map<String, String> repair(List<SheetValue> raw) {
		Map<String, String> sheet = new LinkedHashMap<>();
		List<SheetField> fields = game.sheet().stream().flatMap(section -> section.fields().stream()).toList();
		for (SheetValue value : Clean.list(raw, 100, value -> value)) {
			fields.stream().filter(field -> field.key().equals(value.key())).findFirst()
					.ifPresent(field -> sheet.putAll(accepted(field, tidied(field, Clean.text(value.value(), Clean.SHORT)))));
		}
		return sheet;
	}

	private Map<String, String> accepted(SheetField field, String value) {
		try {
			return value.isBlank() ? Map.of() : rulesets.check(game.key(), Map.of(field.key(), value));
		} catch (InvalidInputException wrong) {
			return Map.of();
		}
	}

	private static String tidied(SheetField field, String value) {
		if (field.kind() == FieldKind.NUMBER) {
			Matcher number = NUMBER.matcher(value);
			return number.find() ? number.group() : "";
		}
		return field.options().stream().filter(value::equalsIgnoreCase).findFirst().orElse(value);
	}
}
