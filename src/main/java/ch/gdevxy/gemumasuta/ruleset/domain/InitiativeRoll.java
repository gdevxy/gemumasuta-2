package ch.gdevxy.gemumasuta.ruleset.domain;

import ch.gdevxy.gemumasuta.ruleset.CombatProfile.Initiative;

/** @param together everybody of one kind shares a single roll */
public record InitiativeRoll(Amount amount, Amount dice, int sides, boolean together) {

	Initiative of(Sheet sheet) {
		return new Initiative(amount.of(sheet), dice.of(sheet), sides, together);
	}
}
