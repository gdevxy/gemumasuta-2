package ch.gdevxy.gemumasuta.script;

import java.util.stream.IntStream;
import java.util.stream.Stream;

/** One square of a map. */
public record Spot(int x, int y) {

	/** The squares of somebody that wide and high, of whom this is the top left one. */
	public Stream<Spot> block(int size) {
		return IntStream.range(0, size * size).mapToObj(index -> new Spot(x + index % size, y + index / size));
	}

	int distanceTo(Spot other) {
		return Math.max(Math.abs(x - other.x), Math.abs(y - other.y));
	}
}
