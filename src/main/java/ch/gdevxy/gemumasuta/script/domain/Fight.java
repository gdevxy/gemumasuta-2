package ch.gdevxy.gemumasuta.script.domain;

import ch.gdevxy.gemumasuta.script.BattleMap;
import ch.gdevxy.gemumasuta.script.Ending;
import ch.gdevxy.gemumasuta.script.Foe;
import ch.gdevxy.gemumasuta.script.Piece;
import ch.gdevxy.gemumasuta.script.Room;
import ch.gdevxy.gemumasuta.script.Spot;
import ch.gdevxy.gemumasuta.shared.InvalidInputException;
import java.util.List;

public record Fight(String name, String begin, String plan, String twist, List<Ending> endings, BattleMap map,
		List<Foe> foes, List<Spot> playerSpots) {

	private static final int MOST_ENDINGS = 20;
	private static final int MOST_PIECES = 400;
	private static final int MOST_ROOMS = 40;
	private static final int MOST_FOES = 60;
	private static final int MOST_SPOTS = 40;

	/** Checks what the game master wrote. What was stored before is not checked again. */
	public static Fight written(String name, String begin, String plan, String twist, List<Ending> endings, BattleMap map,
			List<Foe> foes, List<Spot> playerSpots) {
		var ground = written(Written.chosen("The map of the fight", map));
		return new Fight(Written.line("The name of the fight", name), Written.text("The start of the fight", begin),
				Written.text("How they fight", plan), Written.text("The twist of the fight", twist),
				Written.list("Endings of the fight", endings, MOST_ENDINGS).stream()
						.map(ending -> new Ending(Written.line("The occasion of an ending", ending.when()), Written.text("The text of an ending", ending.text())))
						.toList(),
				ground,
				Written.list("Opponents", foes, MOST_FOES).stream().map(foe -> written(foe, ground)).toList(),
				Written.list("Places for players", playerSpots, MOST_SPOTS).stream()
						.map(spot -> inside(ground, spot, "A place for a player"))
						.toList());
	}

	Fight withFoes(List<Foe> remaining) {
		return new Fight(name, begin, plan, twist, endings, map, remaining, playerSpots);
	}

	private static BattleMap written(BattleMap map) {
		if (!map.possibleSize()) {
			throw new InvalidInputException("A map is at most %d squares wide and %d high.".formatted(BattleMap.WIDEST, BattleMap.HIGHEST));
		}
		var pieces = Written.list("Things on the map", map.pieces(), MOST_PIECES);
		if (!pieces.stream().allMatch(map::contains)) {
			throw new InvalidInputException("Something lies outside the map.");
		}
		var rooms = Written.list("Rooms on the map", map.rooms(), MOST_ROOMS);
		if (!rooms.stream().allMatch(map::contains)) {
			throw new InvalidInputException("A room lies outside the map.");
		}
		return new BattleMap(map.width(), map.height(), Written.chosen("The ground of the map", map.ground()),
				pieces.stream().map(Fight::written).toList(), rooms.stream().map(Fight::written).toList(), map.pictureId());
	}

	private static Piece written(Piece piece) {
		Written.chosen("The kind of a thing on the map", piece.kind());
		if (!piece.possible()) {
			throw new InvalidInputException("Something on the map cannot be like that.");
		}
		return new Piece(piece.kind(), piece.thing(), piece.x(), piece.y(), piece.w(), piece.h(), piece.state(),
				Written.line("The note about a thing on the map", piece.note()), piece.variant());
	}

	private static Room written(Room room) {
		return new Room(Written.line("The name of a room", room.name()), room.x(), room.y(), room.w(), room.h(),
				Written.chosen("The floor of a room", room.ground()), room.unexplored(), room.raised());
	}

	private static Foe written(Foe foe, BattleMap map) {
		inside(map, foe.spot(), "An opponent");
		return new Foe(Written.chosen("The person behind an opponent", foe.personId()), Written.line("The name of an opponent", foe.name()), foe.x(), foe.y());
	}

	private static Spot inside(BattleMap map, Spot spot, String what) {
		if (!map.contains(spot)) {
			throw new InvalidInputException(what + " stands outside the map.");
		}
		return spot;
	}
}
