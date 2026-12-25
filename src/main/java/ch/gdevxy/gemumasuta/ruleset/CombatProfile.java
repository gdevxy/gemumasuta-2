package ch.gdevxy.gemumasuta.ruleset;

import java.util.List;

/**
 * What a sheet means in a fight, already worked out by the game's rules.
 *
 * @param initiative null when the game has no initiative score
 * @param numbers derived values worth showing next to the damage tracks
 */
public record CombatProfile(List<DamageTrack> tracks, Initiative initiative, List<Derived> numbers) {

	/** A row of {@code levels.size()} steps. Labels are empty strings when steps have no name. */
	public record DamageTrack(String key, String label, List<String> levels, int outAt) {
	}

	public record Initiative(int base, int dice) {
	}

	public record Derived(String label, String value) {
	}
}
