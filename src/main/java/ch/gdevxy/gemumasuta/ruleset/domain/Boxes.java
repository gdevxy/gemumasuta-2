package ch.gdevxy.gemumasuta.ruleset.domain;

import ch.gdevxy.gemumasuta.ruleset.CombatProfile.DamageTrack;
import java.util.Collections;

/** As many boxes as an amount, and at least one. Somebody is out when all are marked. */
public record Boxes(String key, String label, Amount count, Share badlyHurtFrom) implements Track {

	/** So many of so many, such as 3 of 5. */
	public record Share(int parts, int of) {

		private int roundedUp(int whole) {
			return Math.ceilDiv(whole * parts, of);
		}
	}

	@Override
	public DamageTrack of(Sheet sheet) {
		int boxes = Math.max(1, count.of(sheet));
		return new DamageTrack(key, label, Collections.nCopies(boxes, ""), boxes, badlyHurtFrom.roundedUp(boxes));
	}
}
