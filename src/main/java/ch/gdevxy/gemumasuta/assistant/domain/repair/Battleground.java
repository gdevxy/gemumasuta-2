package ch.gdevxy.gemumasuta.assistant.domain.repair;

import ch.gdevxy.gemumasuta.assistant.domain.answer.Answers;
import ch.gdevxy.gemumasuta.script.SessionView.BattleMap;
import ch.gdevxy.gemumasuta.script.SessionView.Ground;
import ch.gdevxy.gemumasuta.script.SessionView.Piece;
import ch.gdevxy.gemumasuta.script.SessionView.PieceKind;
import ch.gdevxy.gemumasuta.script.SessionView.Spot;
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
	private static final int WIDEST = 40;
	private static final int HIGHEST = 30;
	private static final int MOST_PIECES = 60;

	private final BattleMap map;
	private final Set<Spot> free;

	private Battleground(BattleMap map) {
		this.map = map;
		this.free = largestArea(map);
	}

	static Battleground of(Answers.BattleMap raw) {
		int width = Math.clamp(raw.width(), SMALLEST, WIDEST);
		int height = Math.clamp(raw.height(), SMALLEST, HIGHEST);
		List<Piece> pieces = Clean.list(raw.pieces(), MOST_PIECES, piece -> inside(piece, width, height));
		return new Battleground(new BattleMap(width, height, raw.ground() == null ? Ground.CONCRETE : raw.ground(), pieces));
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
		int dx = Math.clamp(x, 0, WIDEST) - spot.x();
		int dy = Math.clamp(y, 0, HIGHEST) - spot.y();
		return dx * dx + dy * dy;
	}

	private static Piece inside(Answers.Piece piece, int width, int height) {
		int left = Math.clamp(piece.x(), 0, width);
		int top = Math.clamp(piece.y(), 0, height);
		int right = Math.clamp((long) piece.x() + piece.w(), 0, width);
		int bottom = Math.clamp((long) piece.y() + piece.h(), 0, height);
		return piece.kind() == null || right <= left || bottom <= top ? null
				: new Piece(piece.kind(), left, top, right - left, bottom - top);
	}

	private static Set<Spot> largestArea(BattleMap map) {
		Set<Spot> unseen = IntStream.range(0, map.height()).boxed()
				.flatMap(y -> IntStream.range(0, map.width()).mapToObj(x -> new Spot(x, y)))
				.filter(spot -> standable(map, spot)).collect(Collectors.toSet());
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

	private static boolean standable(BattleMap map, Spot spot) {
		Set<PieceKind> here = map.pieces().stream().filter(piece -> covers(piece, spot)).map(Piece::kind).collect(Collectors.toSet());
		return here.contains(PieceKind.DOOR) || here.isEmpty() || here.equals(Set.of(PieceKind.LIGHT));
	}

	private static boolean covers(Piece piece, Spot spot) {
		return spot.x() >= piece.x() && spot.x() < piece.x() + piece.w() && spot.y() >= piece.y() && spot.y() < piece.y() + piece.h();
	}
}
