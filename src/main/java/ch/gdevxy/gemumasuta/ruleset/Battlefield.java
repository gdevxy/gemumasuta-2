package ch.gdevxy.gemumasuta.ruleset;

import java.util.List;

/**
 * What a fight looks like in a game, apart from its rules.
 *
 * @param conditions what can be wrong with somebody besides damage, in the game's own words
 * @param areas what a blast, a breath or a spell can cover, the usual one first
 * @param pool what the game master collects and spends during a fight, or null when the game has nothing like it
 */
public record Battlefield(Measure measure, List<String> conditions, Scenery scenery, List<AreaKind> areas, Pool pool) {

	/**
	 * @param unit such as "m", or "squares" when the game counts them
	 * @param perSquare how many units one square is long
	 * @param straightDiagonals a diagonal step counts like any other
	 */
	public record Measure(String unit, int perSquare, boolean straightDiagonals) {

		/** The length of a square in words, also where the game itself only counts squares. */
		public String inWords() {
			return unit.equals("squares") ? "a step, about 5 feet" : perSquare + " " + unit;
		}
	}

	/** What stories of this game are made of, by the names the script gives them. The first of each is the usual one. */
	public record Scenery(List<String> moods, List<String> grounds, List<String> things) {
	}

	/**
	 * @param size how large it usually is, in squares: a radius, a side, a length, or how far it reaches around somebody
	 * @param width how wide a line usually is, in squares
	 */
	public record AreaKind(String name, AreaShape shape, int size, int width) {

		public AreaKind(String name, AreaShape shape, int size) {
			this(name, shape, size, 1);
		}
	}

	/** AROUND covers every square within reach of somebody, whatever their size. */
	public enum AreaShape { CIRCLE, SQUARE, CONE, LINE, AROUND }

	/** @param rule how it is filled, for the game master to read */
	public record Pool(String name, String rule, int perPlayer, int perRound) {
	}
}
