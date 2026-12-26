package ch.gdevxy.gemumasuta.ruleset.domain;

import ch.gdevxy.gemumasuta.ruleset.GameSystem.FieldKind;
import ch.gdevxy.gemumasuta.ruleset.GameSystem.SheetField;
import java.util.List;

final class SheetFields {

	private SheetFields() {
	}

	static SheetField number(String key, String label) {
		return number(key, label, 0, 99);
	}

	static SheetField number(String key, String label, int least, int most) {
		return new SheetField(key, label, FieldKind.NUMBER, List.of(), least, most);
	}

	static SheetField text(String key, String label) {
		return new SheetField(key, label, FieldKind.TEXT, List.of(), null, null);
	}

	static SheetField choice(String key, String label, String... options) {
		return new SheetField(key, label, FieldKind.CHOICE, List.of(options), null, null);
	}
}
