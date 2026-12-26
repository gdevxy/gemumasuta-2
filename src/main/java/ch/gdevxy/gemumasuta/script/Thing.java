package ch.gdevxy.gemumasuta.script;

import java.util.List;
import java.util.stream.Stream;

/** What a piece of the map looks like. Its kind says how it behaves. */
public enum Thing {

	WINDOW(PieceKind.WALL, 2, 1), FENCE(PieceKind.WALL, 4, 1), PALISADE(PieceKind.WALL, 4, 1),
	CRATE(PieceKind.COVER, 2, 2), CONTAINER(PieceKind.COVER, 6, 2), BARREL(PieceKind.COVER, 1, 1), BARRIER(PieceKind.COVER, 3, 1),
	RUBBLE(PieceKind.COVER, 2, 1), DESK(PieceKind.COVER, 2, 1), TABLE(PieceKind.COVER, 3, 2), COUNTER(PieceKind.COVER, 4, 1),
	SHELF(PieceKind.COVER, 4, 1), SOFA(PieceKind.COVER, 3, 1), BED(PieceKind.COVER, 2, 1), SERVER(PieceKind.COVER, 3, 1),
	MACHINE(PieceKind.COVER, 3, 2), TANK(PieceKind.COVER, 2, 2), TREE(PieceKind.COVER, 2, 2), BUSH(PieceKind.COVER, 2, 1),
	PILLAR(PieceKind.COVER, 1, 1), PINE(PieceKind.COVER, 2, 2), BOULDER(PieceKind.COVER, 2, 2), LOG(PieceKind.COVER, 3, 1),
	STUMP(PieceKind.COVER, 1, 1), TENT(PieceKind.COVER, 3, 3), WELL(PieceKind.COVER, 2, 2), HAY(PieceKind.COVER, 2, 1),
	SACKS(PieceKind.COVER, 1, 1), CHEST(PieceKind.COVER, 1, 1), BENCH(PieceKind.COVER, 2, 1), BOOKCASE(PieceKind.COVER, 3, 1),
	STATUE(PieceKind.COVER, 1, 1), ALTAR(PieceKind.COVER, 3, 1), COFFIN(PieceKind.COVER, 2, 1), THRONE(PieceKind.COVER, 1, 1),
	ANVIL(PieceKind.COVER, 1, 1), STALAGMITE(PieceKind.COVER, 1, 1),
	CAR(PieceKind.VEHICLE, 4, 2), VAN(PieceKind.VEHICLE, 5, 2), TRUCK(PieceKind.VEHICLE, 8, 3), AIRCRAFT(PieceKind.VEHICLE, 10, 7),
	CART(PieceKind.VEHICLE, 3, 2), BOAT(PieceKind.VEHICLE, 5, 2),
	GATE(PieceKind.DOOR, 4, 1), PORTCULLIS(PieceKind.DOOR, 2, 1),
	LAVA(PieceKind.WATER, 4, 3), CHASM(PieceKind.WATER, 4, 3),
	NEON(PieceKind.LIGHT, 2, 1), FIRE(PieceKind.LIGHT, 1, 1), TORCH(PieceKind.LIGHT, 1, 1), BRAZIER(PieceKind.LIGHT, 1, 1),
	CANDLES(PieceKind.LIGHT, 1, 1), CRYSTAL(PieceKind.LIGHT, 1, 1);

	private final PieceKind kind;
	private final int usualWidth;
	private final int usualHeight;

	Thing(PieceKind kind, int usualWidth, int usualHeight) {
		this.kind = kind;
		this.usualWidth = usualWidth;
		this.usualHeight = usualHeight;
	}

	public static List<Thing> of(PieceKind kind) {
		return Stream.of(values()).filter(thing -> thing.kind == kind).toList();
	}

	public PieceKind kind() {
		return kind;
	}

	/** Such as "4 by 2", in squares. */
	public String usualSize() {
		return usualWidth + " by " + usualHeight;
	}
}
