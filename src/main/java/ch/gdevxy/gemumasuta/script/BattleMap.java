package ch.gdevxy.gemumasuta.script;

import java.util.ArrayList;
import java.util.Collection;
import java.util.Comparator;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import java.util.function.Predicate;
import java.util.function.UnaryOperator;
import java.util.stream.IntStream;
import java.util.stream.Stream;

/**
 * Measured in squares. One square is one metre. The one place that knows the geometry of a battleground.
 *
 * @param pictureId a picture of the place to lie under everything, or null for a drawn floor
 */
public record BattleMap(int width, int height, Ground ground, List<Piece> pieces, List<Room> rooms, UUID pictureId) {

	public static final int WIDEST = 40;
	public static final int HIGHEST = 30;

	public BattleMap {
		rooms = rooms == null ? List.of() : rooms;
	}

	public BattleMap(int width, int height, Ground ground, List<Piece> pieces) {
		this(width, height, ground, pieces, List.of(), null);
	}

	public boolean possibleSize() {
		return width >= 1 && width <= WIDEST && height >= 1 && height <= HIGHEST;
	}

	public boolean contains(Spot spot) {
		return spot.x() >= 0 && spot.x() < width && spot.y() >= 0 && spot.y() < height;
	}

	public boolean contains(Piece piece) {
		return fits(piece.x(), piece.w(), width) && fits(piece.y(), piece.h(), height);
	}

	public boolean contains(Room room) {
		return fits(room.x(), room.w(), width) && fits(room.y(), room.h(), height);
	}

	/** A dark room stays dark inside a hall that everyone has seen. */
	public boolean isUnexplored(Spot spot) {
		return rooms.stream().anyMatch(room -> room.unexplored() && room.covers(spot));
	}

	public BattleMap exploredAt(Spot spot) {
		return withRooms(rooms.stream().map(room -> room.covers(spot) ? room.explored() : room).toList());
	}

	public BattleMap withRoom(int index, UnaryOperator<Room> change) {
		return withRooms(changed(rooms, index, change));
	}

	public BattleMap withPiece(int index, UnaryOperator<Piece> change) {
		return new BattleMap(width, height, ground, changed(pieces, index, change), rooms, pictureId);
	}

	public List<Room> unexploredRooms() {
		return rooms.stream().filter(Room::unexplored).toList();
	}

	/** Without what stands in the dark or is yet to come, and without anything written for the game master. A picture shows every room, so it stays out. */
	public BattleMap asPlayersSeeIt() {
		return new BattleMap(width, height, ground,
				pieces.stream().filter(this::isSeen).map(Piece::asPlayersSeeIt).toList(),
				rooms.stream().map(Room::asPlayersSeeIt).toList(), null);
	}

	/** Walls and doors show from either side. Anything else would tell what stands in the dark, even with one corner. */
	private boolean isSeen(Piece piece) {
		var covered = squares().filter(piece::covers);
		var isSeen = piece.kind() == PieceKind.WALL || piece.kind() == PieceKind.DOOR ? covered.anyMatch(spot -> !isUnexplored(spot)) : covered.noneMatch(this::isUnexplored);
		return !piece.isAbsent() && isSeen;
	}

	private BattleMap withRooms(List<Room> next) {
		return new BattleMap(width, height, ground, pieces, next, pictureId);
	}

	private static <T> List<T> changed(List<T> items, int index, UnaryOperator<T> change) {
		var next = new ArrayList<>(items);
		next.set(index, change.apply(items.get(index)));
		return List.copyOf(next);
	}

	/** A door can be stood in even when it is drawn over a wall. */
	public boolean canStandOn(Spot spot) {
		var here = pieces.stream().filter(piece -> piece.covers(spot)).toList();
		return contains(spot) && (here.stream().anyMatch(piece -> piece.kind() == PieceKind.DOOR) || here.stream().noneMatch(Piece::isInTheWay));
	}

	/** The wanted square itself when it is free. A square to stand on comes first, then any other that is not taken. */
	public Optional<Spot> nearestFree(Spot wanted, Collection<Spot> taken, int space) {
		return nearest(wanted, spot -> spot.block(space).allMatch(square -> !taken.contains(square) && canStandOn(square)))
				.or(() -> nearest(wanted, spot -> spot.block(space).allMatch(square -> !taken.contains(square) && contains(square))));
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
