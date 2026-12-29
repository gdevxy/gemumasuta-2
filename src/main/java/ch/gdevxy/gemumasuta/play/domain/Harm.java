package ch.gdevxy.gemumasuta.play.domain;

import ch.gdevxy.gemumasuta.ruleset.CombatProfile.Grades;
import ch.gdevxy.gemumasuta.shared.InvalidInputException;

/** Which kind of damage a blow does, or a healing takes away. */
public enum Harm {

	/** Also everything that hurts a track with only one kind of damage. */
	LIGHTER,
	GRAVER,
	/** Of the lighter kind, but somebody's own choice, so it counts in full and never reaches anybody else. */
	SPENT;

	public static Harm of(boolean grave, boolean spent) {
		if (grave && spent) {
			throw new InvalidInputException("What somebody spends is always the lighter kind of damage.");
		}
		return grave ? GRAVER : spent ? SPENT : LIGHTER;
	}

	String nameIn(Grades grades) {
		return this == GRAVER ? grades.graver() : grades.lighter();
	}
}
