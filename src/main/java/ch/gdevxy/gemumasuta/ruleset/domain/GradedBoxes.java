package ch.gdevxy.gemumasuta.ruleset.domain;

import ch.gdevxy.gemumasuta.ruleset.CombatProfile.DamageTrack;
import ch.gdevxy.gemumasuta.ruleset.CombatProfile.Grades;
import java.util.Collections;

/**
 * As many boxes as an amount, and at least one, for two kinds of damage.
 * Somebody is badly hurt when all are marked, and out when all are marked with the graver kind.
 *
 * @param decides false when a full track neither hurts anybody nor puts them out
 */
public record GradedBoxes(String key, String label, Amount count, Grades grades, boolean decides) implements Track {

	@Override
	public DamageTrack of(Sheet sheet) {
		int boxes = Math.max(1, count.of(sheet));
		return new DamageTrack(key, label, Collections.nCopies(boxes, ""), boxes, boxes, grades, decides);
	}
}
