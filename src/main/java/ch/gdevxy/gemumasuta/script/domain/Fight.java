package ch.gdevxy.gemumasuta.script.domain;

import ch.gdevxy.gemumasuta.script.SessionView.BattleMap;
import ch.gdevxy.gemumasuta.script.SessionView.Ending;
import ch.gdevxy.gemumasuta.script.SessionView.Foe;
import ch.gdevxy.gemumasuta.script.SessionView.Piece;
import ch.gdevxy.gemumasuta.script.SessionView.Spot;
import ch.gdevxy.gemumasuta.shared.InvalidInputException;
import java.util.List;

public record Fight(String name, String begin, String plan, String twist, List<Ending> endings, BattleMap map,
		List<Foe> foes, List<Spot> playerSpots) {

	private static final int WIDEST = 40;
	private static final int HIGHEST = 30;
	private static final int MOST_ENDINGS = 20;
	private static final int MOST_PIECES = 400;
	private static final int MOST_FOES = 60;
	private static final int MOST_SPOTS = 40;

	public Fight {
		name = Written.line("The name of the fight", name);
		begin = Written.text("The start of the fight", begin);
		plan = Written.text("How they fight", plan);
		twist = Written.text("The twist of the fight", twist);
		endings = Written.list("Endings of the fight", endings, MOST_ENDINGS).stream()
				.map(ending -> new Ending(Written.line("The occasion of an ending", ending.when()), Written.text("The text of an ending", ending.text())))
				.toList();
		map = checked(Written.chosen("The map of the fight", map));
		foes = Written.list("Opponents", foes, MOST_FOES).stream().map(Fight::checked).toList();
		playerSpots = Written.list("Places for players", playerSpots, MOST_SPOTS);
		for (var foe : foes) {
			requireInside(map, foe.x(), foe.y(), "An opponent");
		}
		for (var spot : playerSpots) {
			requireInside(map, spot.x(), spot.y(), "A place for a player");
		}
	}

	Fight withFoes(List<Foe> remaining) {
		return new Fight(name, begin, plan, twist, endings, map, remaining, playerSpots);
	}

	private static BattleMap checked(BattleMap map) {
		if (map.width() < 1 || map.width() > WIDEST || map.height() < 1 || map.height() > HIGHEST) {
			throw new InvalidInputException("A map is at most %d squares wide and %d high.".formatted(WIDEST, HIGHEST));
		}
		var pieces = Written.list("Things on the map", map.pieces(), MOST_PIECES);
		if (!pieces.stream().allMatch(piece -> fits(piece, map))) {
			throw new InvalidInputException("Something lies outside the map.");
		}
		pieces.forEach(piece -> Written.chosen("The kind of a thing on the map", piece.kind()));
		return new BattleMap(map.width(), map.height(), Written.chosen("The ground of the map", map.ground()), pieces);
	}

	private static boolean fits(Piece piece, BattleMap map) {
		return fits(piece.x(), piece.w(), map.width()) && fits(piece.y(), piece.h(), map.height());
	}

	private static boolean fits(int start, int length, int available) {
		return start >= 0 && length >= 1 && length <= available && start <= available - length;
	}

	private static Foe checked(Foe foe) {
		return new Foe(Written.chosen("The person behind an opponent", foe.personId()), Written.line("The name of an opponent", foe.name()), foe.x(), foe.y());
	}

	private static void requireInside(BattleMap map, int x, int y, String what) {
		if (!fits(x, 1, map.width()) || !fits(y, 1, map.height())) {
			throw new InvalidInputException(what + " stands outside the map.");
		}
	}
}
