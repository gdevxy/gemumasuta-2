package ch.gdevxy.gemumasuta.script;

import java.util.Objects;

/**
 * @param thing what it looks like, or null for the plainest of its kind
 * @param state what happened to it, or null when nothing did
 * @param note for the game master alone
 * @param variant picks one of the ways it can be drawn, such as the colour of a car, or null to leave it to where it stands
 */
public record Piece(PieceKind kind, Thing thing, int x, int y, int w, int h, PieceState state, String note, Integer variant) {

	public Piece {
		note = Objects.requireNonNullElse(note, "");
	}

	public Piece(PieceKind kind, int x, int y, int w, int h) {
		this(kind, null, x, y, w, h, null, "", null);
	}

	public boolean possible() {
		return kind != null && (thing == null || thing.kind() == kind) && kind.canBe(state);
	}

	public Piece in(PieceState next) {
		return new Piece(kind, thing, x, y, w, h, next, note, variant);
	}

	boolean isAbsent() {
		return state == PieceState.ABSENT;
	}

	/** A locked door looks like any closed one until somebody tries it. */
	Piece asPlayersSeeIt() {
		return new Piece(kind, thing, x, y, w, h, state == PieceState.LOCKED ? null : state, "", variant);
	}

	boolean covers(Spot spot) {
		return spot.x() >= x && spot.x() - x < w && spot.y() >= y && spot.y() - y < h;
	}

	/** The wreck of a vehicle stays where it is. */
	boolean isInTheWay() {
		return kind.fillsItsSquares() && !isAbsent() && (state != PieceState.BROKEN || kind == PieceKind.VEHICLE);
	}
}
