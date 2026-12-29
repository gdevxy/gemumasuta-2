package ch.gdevxy.gemumasuta.ruleset.domain;

import ch.gdevxy.gemumasuta.ruleset.CombatProfile.Derived;
import java.util.Optional;
import org.jspecify.annotations.Nullable;

/** Something worth seeing next to the damage during a fight. */
public sealed interface ShownNumber {

	String label();

	Optional<Derived> of(Sheet sheet);

	/** @param unit null for the bare number */
	record Counted(String label, Amount amount, @Nullable Unit unit) implements ShownNumber {

		@Override
		public Optional<Derived> of(Sheet sheet) {
			int number = amount.of(sheet);
			return Optional.of(new Derived(label, unit == null ? String.valueOf(number) : unit.with(number)));
		}
	}

	/** @param whenEmpty null when it is left out then */
	record Written(String label, String field, @Nullable String whenEmpty) implements ShownNumber {

		@Override
		public Optional<Derived> of(Sheet sheet) {
			return sheet.text(field).or(() -> Optional.ofNullable(whenEmpty)).map(text -> new Derived(label, text));
		}
	}

	/** Such as "die" and "dice". */
	record Unit(String one, String many) {

		private String with(int number) {
			return number + " " + (number == 1 ? one : many);
		}
	}
}
