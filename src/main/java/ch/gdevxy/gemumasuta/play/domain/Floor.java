package ch.gdevxy.gemumasuta.play.domain;

import ch.gdevxy.gemumasuta.script.BattleMap;
import ch.gdevxy.gemumasuta.script.Spot;
import java.util.HashSet;
import java.util.Set;
import java.util.stream.Stream;

/** Finds everyone a square of their own when a fight starts. */
final class Floor {

	private final BattleMap map;
	private final Set<Spot> taken = new HashSet<>();

	Floor(BattleMap map, Stream<Spot> taken) {
		this(map);
		taken.forEach(this.taken::add);
	}

	Floor(BattleMap map) {
		this.map = map;
	}

	/** Only a map without any free square makes people share one. */
	Spot take(Spot wanted, int space) {
		var spot = map.nearestFree(wanted, taken, space).orElse(wanted);
		spot.block(space).forEach(taken::add);
		return spot;
	}
}
