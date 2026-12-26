package ch.gdevxy.gemumasuta.ruleset.domain;

import ch.gdevxy.gemumasuta.ruleset.Battlefield.Scenery;
import java.util.List;

final class Sceneries {

	static final Scenery MODERN = new Scenery(
			List.of("INTERIOR", "STREET", "INDUSTRIAL", "CLINICAL", "OPEN_ROAD", "SKYLINE"),
			List.of("CONCRETE", "ASPHALT", "TILE", "WOOD", "GRASS", "METAL"),
			List.of("WINDOW", "FENCE", "GATE", "CRATE", "CONTAINER", "BARREL", "BARRIER", "RUBBLE", "DESK", "TABLE", "COUNTER", "SHELF", "SOFA",
					"BED", "SERVER", "MACHINE", "TANK", "TREE", "BUSH", "PILLAR", "CAR", "VAN", "TRUCK", "AIRCRAFT", "NEON", "FIRE"));

	static final Scenery FANTASTIC = new Scenery(
			List.of("TAVERN", "VILLAGE", "FOREST", "MOUNTAINS", "DUNGEON", "HALL"),
			List.of("FLAGSTONE", "DIRT", "GRASS", "WOOD", "CAVE", "SAND", "SNOW"),
			List.of("WINDOW", "FENCE", "PALISADE", "GATE", "PORTCULLIS", "PILLAR", "CRATE", "BARREL", "SACKS", "CHEST", "SHELF", "TABLE", "BENCH",
					"COUNTER", "BED", "BOOKCASE", "THRONE", "ALTAR", "STATUE", "COFFIN", "ANVIL", "TREE", "PINE", "BUSH", "STUMP", "LOG", "BOULDER",
					"STALAGMITE", "RUBBLE", "HAY", "WELL", "TENT", "CART", "BOAT", "LAVA", "CHASM", "FIRE", "TORCH", "BRAZIER", "CANDLES", "CRYSTAL"));

	private Sceneries() {
	}
}
