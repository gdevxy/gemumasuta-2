package ch.gdevxy.gemumasuta.ruleset.domain;

import ch.gdevxy.gemumasuta.ruleset.CombatProfile.DamageTrack;
import java.util.List;

/** The same words for everybody. Whoever reaches the last one is out. */
public record NamedSteps(String key, String label, List<String> steps, String badlyHurtFrom) implements Track {

	@Override
	public DamageTrack of(Sheet sheet) {
		return new DamageTrack(key, label, steps, steps.size(), steps.indexOf(badlyHurtFrom) + 1);
	}
}
