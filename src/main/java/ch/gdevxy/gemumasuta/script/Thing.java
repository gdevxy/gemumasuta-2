package ch.gdevxy.gemumasuta.script;

import java.util.List;
import java.util.stream.Stream;

/** What a piece of the map looks like. Its kind says how it behaves. */
public enum Thing {

	WINDOW(PieceKind.WALL), FENCE(PieceKind.WALL),
	CRATE(PieceKind.COVER), CONTAINER(PieceKind.COVER), BARREL(PieceKind.COVER), BARRIER(PieceKind.COVER), RUBBLE(PieceKind.COVER),
	DESK(PieceKind.COVER), TABLE(PieceKind.COVER), COUNTER(PieceKind.COVER), SHELF(PieceKind.COVER), SOFA(PieceKind.COVER), BED(PieceKind.COVER),
	SERVER(PieceKind.COVER), MACHINE(PieceKind.COVER), TANK(PieceKind.COVER), TREE(PieceKind.COVER), BUSH(PieceKind.COVER), PILLAR(PieceKind.COVER),
	CAR(PieceKind.VEHICLE), VAN(PieceKind.VEHICLE), TRUCK(PieceKind.VEHICLE), AIRCRAFT(PieceKind.VEHICLE),
	GATE(PieceKind.DOOR),
	NEON(PieceKind.LIGHT), FIRE(PieceKind.LIGHT);

	private final PieceKind kind;

	Thing(PieceKind kind) {
		this.kind = kind;
	}

	public static List<Thing> of(PieceKind kind) {
		return Stream.of(values()).filter(thing -> thing.kind == kind).toList();
	}

	public PieceKind kind() {
		return kind;
	}
}
