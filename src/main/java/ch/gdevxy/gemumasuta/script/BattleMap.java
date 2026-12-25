package ch.gdevxy.gemumasuta.script;

import java.util.Collection;
import java.util.Comparator;
import java.util.List;
import java.util.Optional;
import java.util.function.Predicate;
import java.util.stream.IntStream;
import java.util.stream.Stream;

/** Measured in squares. One square is one metre. The one place that knows the geometry of a battleground. */
public record BattleMap(int width, int height, Ground ground, List<Piece> pieces) {

	public static final int WIDEST = 40;
	public static final int HIGHEST = 30;

	public boolean possibleSize() {
		return width >= 1 && width <= WIDEST && height >= 1 && height <= HIGHEST;
	}

	public boolean contains(Spot spot) {
		return spot.x() >= 0 && spot.x() < width && spot.y() >= 0 && spot.y() < height;
	}

	public boolean contains(Piece piece) {
		return fits(piece.x(), piece.w(), width) && fits(piece.y(), piece.h(), height);
	}

	/** A door can be stood in even when it is drawn over a wall. */
	public boolean canStandOn(Spot spot) {
		var here = pieces.stream().filter(piece -> piece.covers(spot)).map(Piece::kind).toList();
		return contains(spot) && (here.contains(PieceKind.DOOR) || here.stream().noneMatch(PieceKind::fillsItsSquares));
	}

	/** The wanted square itself when it is free. A square to stand on comes first, then any other that is not taken. */
	public Optional<Spot> nearestFree(Spot wanted, Collection<Spot> taken) {
		return nearest(wanted, spot -> !taken.contains(spot) && canStandOn(spot))
				.or(() -> nearest(wanted, spot -> !taken.contains(spot)));
	}

	private Optional<Spot> nearest(Spot wanted, Predicate<Spot> suitable) {
		return squares().filter(suitable).min(Comparator.comparingInt(wanted::distanceTo));
	}

	private Stream<Spot> squares() {
		return IntStream.range(0, height).boxed().flatMap(y -> IntStream.range(0, width).mapToObj(x -> new Spot(x, y)));
	}

	private static boolean fits(int start, int length, int available) {
		return start >= 0 && length >= 1 && length <= available && start <= available - length;
	}
}
