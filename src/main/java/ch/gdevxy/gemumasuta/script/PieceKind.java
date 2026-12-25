package ch.gdevxy.gemumasuta.script;

/** Only a DOOR opens a way through what it overlaps, and LIGHT is decoration. Everything else fills its squares. */
public enum PieceKind {

	WALL, COVER, VEHICLE, DOOR, WATER, LIGHT;

	/** People fight behind cover, not on top of it. */
	boolean fillsItsSquares() {
		return this != DOOR && this != LIGHT;
	}
}
