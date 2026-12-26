package ch.gdevxy.gemumasuta.ruleset;

import java.util.List;

/**
 * What a sheet means in a fight, already worked out by the game's rules.
 *
 * @param initiative null when the game has no initiative score
 * @param numbers derived values worth showing next to the damage tracks
 * @param space how many squares somebody is wide and high
 * @param squad everybody of one kind acts in the same turn, and a blow too big for one of them goes on to the next
 */
public record CombatProfile(List<DamageTrack> tracks, Initiative initiative, List<Derived> numbers, int space, boolean squad) {

	/**
	 * A row of steps, or a pool that is counted down when there are none.
	 *
	 * @param levels empty strings when steps have no name, and nothing at all for a pool
	 * @param badlyHurtAt how much damage it takes until everybody can see it
	 */
	public record DamageTrack(String key, String label, List<String> levels, int outAt, int badlyHurtAt) {

		public static DamageTrack pool(String key, String label, int size, int badlyHurtAt) {
			return new DamageTrack(key, label, List.of(), size, badlyHurtAt);
		}

		public int most() {
			return levels.isEmpty() ? outAt : levels.size();
		}
	}

	/** @param together everybody of one kind shares a single roll */
	public record Initiative(int base, int dice, int sides, boolean together) {
	}

	public record Derived(String label, String value) {
	}
}
