package ch.gdevxy.gemumasuta.script;

/** One square of a map. */
public record Spot(int x, int y) {

	int distanceTo(Spot other) {
		return Math.max(Math.abs(x - other.x), Math.abs(y - other.y));
	}
}
