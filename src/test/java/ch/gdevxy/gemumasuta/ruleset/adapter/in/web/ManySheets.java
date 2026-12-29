package ch.gdevxy.gemumasuta.ruleset.adapter.in.web;

import ch.gdevxy.gemumasuta.ruleset.GameSystem;
import ch.gdevxy.gemumasuta.ruleset.GameSystem.FieldKind;
import ch.gdevxy.gemumasuta.ruleset.GameSystem.SheetField;
import java.util.ArrayList;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Random;
import java.util.TreeMap;
import java.util.function.Function;
import java.util.stream.Stream;

/** Sheets as game masters leave them: empty, half done, usual, extreme, and with words where numbers belong. */
final class ManySheets {

	private static final int MIXED = 60;
	private static final List<String> ODD_NUMBERS = List.of("0", "1", "-1", "-3", "7", "10", "11", " 04 ", "+5", "3.5", "999", "12345", "a lot", " ");
	private static final List<String> TEXTS = List.of("Whistling", "  two words ", "12", "\0", "");

	private ManySheets() {
	}

	static List<Map<String, String>> of(GameSystem system) {
		var fields = system.sheet().stream().flatMap(section -> section.fields().stream()).toList();
		var sheets = new LinkedHashSet<Map<String, String>>();
		sheets.add(Map.of());
		sheets.add(Map.of("unknown", "5"));
		fields.forEach(field -> values(field).forEach(value -> sheets.add(Map.of(field.key(), value))));
		var usual = filled(fields, ManySheets::middle);
		sheets.add(filled(fields, field -> values(field).getFirst()));
		sheets.add(usual);
		sheets.add(filled(fields, field -> field.kind() == FieldKind.NUMBER ? String.valueOf(field.most()) : middle(field)));
		fields.forEach(field -> sheets.add(without(usual, field.key())));
		choicesTogether(fields).forEach(sheets::add);
		var random = new Random(20261229);
		for (int i = 0; i < MIXED; i++) {
			sheets.add(mixed(fields, random));
		}
		return List.copyOf(sheets);
	}

	private static List<String> values(SheetField field) {
		return switch (field.kind()) {
			case NUMBER -> Stream.concat(Stream.of(field.least(), (field.least() + field.most()) / 2, field.most()).map(String::valueOf), ODD_NUMBERS.stream()).toList();
			case CHOICE -> Stream.concat(field.options().stream(), Stream.of(field.options().getFirst().toLowerCase(), "Nonsense", " ")).toList();
			case TEXT -> TEXTS;
		};
	}

	private static String middle(SheetField field) {
		return switch (field.kind()) {
			case NUMBER -> String.valueOf((field.least() + field.most()) / 2);
			case CHOICE -> field.options().get(field.options().size() / 2);
			case TEXT -> "Whistling";
		};
	}

	private static Map<String, String> filled(List<SheetField> fields, Function<SheetField, String> value) {
		var sheet = new TreeMap<String, String>();
		fields.forEach(field -> sheet.put(field.key(), value.apply(field)));
		return sheet;
	}

	private static Map<String, String> without(Map<String, String> sheet, String key) {
		var rest = new TreeMap<>(sheet);
		rest.remove(key);
		return rest;
	}

	/** Every organization with every role on several levels, for a game that has them. */
	private static List<Map<String, String>> choicesTogether(List<SheetField> fields) {
		var organizations = choices(fields, "organization");
		var roles = choices(fields, "role");
		var sheets = new ArrayList<Map<String, String>>();
		for (var organization : organizations) {
			for (var role : roles) {
				for (var level : List.of("", "1", "2", "3", "8", "20")) {
					sheets.add(new TreeMap<>(Map.of("organization", organization, "role", role, "level", level)));
				}
			}
		}
		return sheets;
	}

	private static List<String> choices(List<SheetField> fields, String key) {
		return fields.stream().filter(field -> field.key().equals(key)).flatMap(field -> values(field).stream()).toList();
	}

	private static Map<String, String> mixed(List<SheetField> fields, Random random) {
		var sheet = new TreeMap<String, String>();
		fields.stream().filter(_ -> random.nextInt(3) > 0).forEach(field -> {
			var values = values(field);
			sheet.put(field.key(), values.get(random.nextInt(values.size())));
		});
		return sheet;
	}
}
