package ch.gdevxy.gemumasuta.play.domain;

import ch.gdevxy.gemumasuta.script.SessionView.BattleMap;
import ch.gdevxy.gemumasuta.script.SessionView.Piece;
import ch.gdevxy.gemumasuta.script.SessionView.PieceKind;
import java.util.Comparator;
import java.util.HashSet;
import java.util.Optional;
import java.util.Set;
import java.util.function.Predicate;
import java.util.stream.IntStream;
import java.util.stream.Stream;

/** Finds everyone a square of their own when a fight starts. */
final class Floor {

	private static final Set<PieceKind> NOWHERE_TO_STAND = Set.of(PieceKind.WALL, PieceKind.VEHICLE, PieceKind.WATER);

	private final BattleMap map;
	private final Set<Square> taken = new HashSet<>();

	Floor(BattleMap map) {
		this.map = map;
	}

	/** @return the wanted square, or the nearest free one. Only a map without any free square makes people share. */
	Square take(Square wanted) {
		var square = taken.contains(wanted)
				? nearestFree(wanted, this::canStand).or(() -> nearestFree(wanted, any -> true)).orElse(wanted)
				: wanted;
		taken.add(square);
		return square;
	}

	private Optional<Square> nearestFree(Square wanted, Predicate<Square> suitable) {
		return squares().filter(square -> !taken.contains(square)).filter(suitable)
				.min(Comparator.comparingInt(wanted::distanceTo));
	}

	private Stream<Square> squares() {
		return IntStream.range(0, map.height()).boxed().flatMap(y -> IntStream.range(0, map.width()).mapToObj(x -> new Square(x, y)));
	}

	private boolean canStand(Square square) {
		return map.pieces().stream().filter(piece -> NOWHERE_TO_STAND.contains(piece.kind())).noneMatch(piece -> covers(piece, square));
	}

	private static boolean covers(Piece piece, Square square) {
		return square.x() >= piece.x() && square.x() < piece.x() + piece.w() && square.y() >= piece.y() && square.y() < piece.y() + piece.h();
	}
}
