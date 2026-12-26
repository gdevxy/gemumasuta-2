package ch.gdevxy.gemumasuta.assistant.domain.repair;

import ch.gdevxy.gemumasuta.assistant.domain.answer.Answers;
import ch.gdevxy.gemumasuta.ruleset.Battlefield.Scenery;
import ch.gdevxy.gemumasuta.script.BattleMap;
import ch.gdevxy.gemumasuta.script.Ground;
import ch.gdevxy.gemumasuta.script.Piece;
import ch.gdevxy.gemumasuta.script.PieceKind;
import ch.gdevxy.gemumasuta.script.Room;
import ch.gdevxy.gemumasuta.script.Spot;
import ch.gdevxy.gemumasuta.script.Thing;
import java.util.ArrayDeque;
import java.util.Comparator;
import java.util.Deque;
import java.util.HashSet;
import java.util.List;
import java.util.Optional;
import java.util.Set;
import java.util.stream.Collectors;
import java.util.stream.IntStream;

/** A map on which everybody stands on a square of their own, and can walk to everybody else. */
final class Battleground {

	private static final int SMALLEST = 8;
	private static final int MOST_PIECES = 80;
	private static final int MOST_ROOMS = 10;

	private final BattleMap map;
	private final Set<Spot> free;

	private Battleground(BattleMap map) {
		this.map = map;
		this.free = largestArea(map);
	}

	static Battleground of(Answers.BattleMap raw, Scenery scenery) {
		int width = Math.clamp(raw.width(), SMALLEST, BattleMap.WIDEST);
		int height = Math.clamp(raw.height(), SMALLEST, BattleMap.HIGHEST);
		List<Piece> pieces = Clean.list(raw.pieces(), MOST_PIECES, piece -> inside(piece, width, height, scenery));
		return new Battleground(new BattleMap(width, height, ground(raw.ground(), scenery), pieces,
				Clean.list(raw.rooms(), MOST_ROOMS, room -> inside(room, width, height, scenery)), null));
	}

	BattleMap map() {
		return map;
	}

	/** The free square closest to the wish, which is then taken. */
	Optional<Spot> place(int x, int y) {
		Optional<Spot> closest = free.stream().min(Comparator.<Spot>comparingInt(spot -> distance(spot, x, y))
				.thenComparingInt(Spot::y).thenComparingInt(Spot::x));
		closest.ifPresent(free::remove);
		return closest;
	}

	/** Far from everyone given, for people nobody found a place for. */
	Spot farthestFrom(List<Spot> others) {
		return free.stream().max(Comparator.<Spot>comparingInt(spot -> others.stream()
						.mapToInt(other -> distance(spot, other.x(), other.y())).min().orElse(0))
				.thenComparingInt(Spot::y).thenComparingInt(Spot::x)).orElse(new Spot(0, 0));
	}

	private static int distance(Spot spot, int x, int y) {
		int dx = Math.clamp(x, 0, BattleMap.WIDEST) - spot.x();
		int dy = Math.clamp(y, 0, BattleMap.HIGHEST) - spot.y();
		return dx * dx + dy * dy;
	}

	private static Piece inside(Answers.Piece piece, int width, int height, Scenery scenery) {
		int left = Math.clamp(piece.x(), 0, width);
		int top = Math.clamp(piece.y(), 0, height);
		int right = Math.clamp((long) piece.x() + piece.w(), 0, width);
		int bottom = Math.clamp((long) piece.y() + piece.h(), 0, height);
		return piece.kind() == null || right <= left || bottom <= top ? null
				: new Piece(piece.kind(), thing(piece, scenery), left, top, right - left, bottom - top, null, "", null);
	}

	/** Only what belongs to the game. A vehicle always needs a look, because the plainest one is a car. */
	private static Thing thing(Answers.Piece piece, Scenery scenery) {
		var fitting = scenery.things().stream().map(Thing::valueOf).filter(thing -> thing.kind() == piece.kind()).toList();
		return fitting.stream().filter(thing -> thing.name().equals(piece.thing())).findFirst()
				.or(() -> piece.kind() == PieceKind.VEHICLE ? fitting.stream().findFirst() : Optional.empty()).orElse(null);
	}

	private static Ground ground(Ground wanted, Scenery scenery) {
		return wanted != null && scenery.grounds().contains(wanted.name()) ? wanted : Ground.valueOf(scenery.grounds().getFirst());
	}

	private static Room inside(Answers.Room room, int width, int height, Scenery scenery) {
		int left = Math.clamp(room.x(), 0, width);
		int top = Math.clamp(room.y(), 0, height);
		int right = Math.clamp((long) room.x() + room.w(), 0, width);
		int bottom = Math.clamp((long) room.y() + room.h(), 0, height);
		return right <= left || bottom <= top ? null
				: new Room(Clean.text(room.name(), Clean.NAME), left, top, right - left, bottom - top, ground(room.ground(), scenery), room.unexplored(), false);
	}

	private static Set<Spot> largestArea(BattleMap map) {
		Set<Spot> unseen = IntStream.range(0, map.height()).boxed()
				.flatMap(y -> IntStream.range(0, map.width()).mapToObj(x -> new Spot(x, y)))
				.filter(map::canStandOn).collect(Collectors.toSet());
		Set<Spot> largest = Set.of();
		while (unseen.size() > largest.size()) {
			Set<Spot> area = areaAround(unseen.iterator().next(), unseen);
			unseen.removeAll(area);
			largest = area.size() > largest.size() ? area : largest;
		}
		return new HashSet<>(largest);
	}

	private static Set<Spot> areaAround(Spot start, Set<Spot> standable) {
		Set<Spot> area = new HashSet<>(Set.of(start));
		Deque<Spot> edge = new ArrayDeque<>(area);
		while (!edge.isEmpty()) {
			Spot spot = edge.remove();
			for (Spot next : List.of(new Spot(spot.x() + 1, spot.y()), new Spot(spot.x() - 1, spot.y()),
					new Spot(spot.x(), spot.y() + 1), new Spot(spot.x(), spot.y() - 1))) {
				if (standable.contains(next) && area.add(next)) {
					edge.add(next);
				}
			}
		}
		return area;
	}
}
