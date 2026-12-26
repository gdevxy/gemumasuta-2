package ch.gdevxy.gemumasuta.script;

import java.util.List;
import java.util.Set;

/** Only a DOOR opens a way through what it overlaps, and LIGHT is decoration. Everything else fills its squares. */
public enum PieceKind {

	WALL(PieceState.BROKEN),
	COVER(PieceState.BROKEN, PieceState.BURNING, PieceState.ABSENT),
	VEHICLE(PieceState.BROKEN, PieceState.BURNING, PieceState.ABSENT),
	DOOR(PieceState.OPEN, PieceState.LOCKED, PieceState.BROKEN),
	WATER,
	LIGHT(PieceState.OFF, PieceState.BROKEN);

	private final Set<PieceState> states;

	PieceKind(PieceState... states) {
		this.states = Set.of(states);
	}

	public List<PieceState> states() {
		return states.stream().sorted().toList();
	}

	boolean canBe(PieceState state) {
		return state == null || states.contains(state);
	}

	/** People fight behind cover, not on top of it. */
	boolean fillsItsSquares() {
		return this != DOOR && this != LIGHT;
	}
}
