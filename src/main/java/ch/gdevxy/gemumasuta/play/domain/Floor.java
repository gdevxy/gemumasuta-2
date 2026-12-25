package ch.gdevxy.gemumasuta.play.domain;

import ch.gdevxy.gemumasuta.script.BattleMap;
import ch.gdevxy.gemumasuta.script.Spot;
import java.util.HashSet;
import java.util.Set;

/** Finds everyone a square of their own when a fight starts. */
final class Floor {

	private final BattleMap map;
	private final Set<Spot> taken = new HashSet<>();

	Floor(BattleMap map) {
		this.map = map;
	}

	/** Only a map without any free square makes people share one. */
	Spot take(Spot wanted) {
		var spot = map.nearestFree(wanted, taken).orElse(wanted);
		taken.add(spot);
		return spot;
	}
}
