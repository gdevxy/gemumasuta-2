package ch.gdevxy.gemumasuta.ruleset.domain;

import ch.gdevxy.gemumasuta.ruleset.GameSystem.FieldKind;
import ch.gdevxy.gemumasuta.ruleset.GameSystem.SheetField;
import java.util.List;

final class SheetFields {

	private SheetFields() {
	}

	static SheetField number(String key, String label) {
		return new SheetField(key, label, FieldKind.NUMBER, List.of());
	}

	static SheetField text(String key, String label) {
		return new SheetField(key, label, FieldKind.TEXT, List.of());
	}

	static SheetField choice(String key, String label, String... options) {
		return new SheetField(key, label, FieldKind.CHOICE, List.of(options));
	}
}
