package ch.gdevxy.gemumasuta.play.domain;

import ch.gdevxy.gemumasuta.script.BattleMap;
import ch.gdevxy.gemumasuta.script.Spot;
import ch.gdevxy.gemumasuta.shared.Inputs;
import ch.gdevxy.gemumasuta.shared.InvalidInputException;
import java.util.UUID;

/**
 * A part of the battleground that something fills for a while, such as fog. Measured in squares.
 *
 * @param x the top left corner of a square, the middle of a circle, or where a cone or a line starts
 * @param size the side of a square, the radius of a circle, or the length of a cone or a line
 * @param width how wide a line is. Means nothing for the others
 * @param angle where a cone or a line points, in degrees clockwise from the right
 */
public record Area(UUID id, String name, Shape shape, double x, double y, int size, int width, int angle) {

	private static final int LONGEST_NAME = 40;
	private static final int FULL_CIRCLE = 360;

	public enum Shape { CIRCLE, SQUARE, CONE, LINE }

	Area on(BattleMap map) {
		if (shape == null || size < 1 || size > BattleMap.WIDEST || width < 1 || width > BattleMap.WIDEST) {
			throw new InvalidInputException("An area is between 1 and %d squares large.".formatted(BattleMap.WIDEST));
		}
		if (!touches(map)) {
			throw new InvalidInputException("That is outside the map.");
		}
		return new Area(id == null ? UUID.randomUUID() : id, Inputs.requiredText("The name", name, LONGEST_NAME), shape, x, y, size, width,
				Math.floorMod(angle, FULL_CIRCLE));
	}

	/** The square in its middle. Players learn of the area once they see it. */
	Spot heart() {
		double along = shape == Shape.CONE || shape == Shape.LINE ? size / 2.0 : 0;
		double inside = shape == Shape.SQUARE ? size / 2.0 : 0;
		var direction = Math.toRadians(angle);
		return new Spot((int) Math.floor(x + inside + along * Math.cos(direction)), (int) Math.floor(y + inside + along * Math.sin(direction)));
	}

	private boolean touches(BattleMap map) {
		double before = shape == Shape.SQUARE ? size : 0;
		return x > -before - 1 && y > -before - 1 && x < map.width() + 1 && y < map.height() + 1;
	}
}
