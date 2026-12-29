package ch.gdevxy.gemumasuta.ruleset;

import java.util.List;
import org.jspecify.annotations.Nullable;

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
	 * @param outAt how much damage puts somebody out. With grades, only the graver kind counts for that
	 * @param badlyHurtAt how much damage of any kind it takes until everybody can see it
	 * @param grades null when there is only one kind of damage
	 * @param decides whether this track says that somebody is hurt or out
	 */
	public record DamageTrack(String key, String label, List<String> levels, int outAt, int badlyHurtAt, @Nullable Grades grades, boolean decides) {

		public DamageTrack(String key, String label, List<String> levels, int outAt, int badlyHurtAt) {
			this(key, label, levels, outAt, badlyHurtAt, null, true);
		}

		public static DamageTrack pool(String key, String label, int size, int badlyHurtAt) {
			return new DamageTrack(key, label, List.of(), size, badlyHurtAt);
		}

		public int most() {
			return levels.isEmpty() ? outAt : levels.size();
		}
	}

	/**
	 * The two kinds of damage, in the game's own words.
	 *
	 * @param lighterHalved only half of a blow of the lighter kind counts, rounded up
	 */
	public record Grades(String lighter, String graver, boolean lighterHalved) {
	}

	/** @param together everybody of one kind shares a single roll */
	public record Initiative(int base, int dice, int sides, boolean together) {
	}

	public record Derived(String label, String value) {
	}
}
