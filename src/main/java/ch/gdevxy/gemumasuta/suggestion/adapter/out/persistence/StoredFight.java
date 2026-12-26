package ch.gdevxy.gemumasuta.suggestion.adapter.out.persistence;

import ch.gdevxy.gemumasuta.script.BattleMap;
import ch.gdevxy.gemumasuta.script.Ending;
import ch.gdevxy.gemumasuta.script.Foe;
import ch.gdevxy.gemumasuta.script.Ground;
import ch.gdevxy.gemumasuta.script.Piece;
import ch.gdevxy.gemumasuta.script.PieceKind;
import ch.gdevxy.gemumasuta.script.PieceState;
import ch.gdevxy.gemumasuta.script.Room;
import ch.gdevxy.gemumasuta.script.SessionView.FightView;
import ch.gdevxy.gemumasuta.script.Spot;
import ch.gdevxy.gemumasuta.script.Thing;
import java.util.List;
import java.util.UUID;

record StoredFight(String name, String begin, String plan, String twist, List<StoredEnding> endings, StoredMap map, List<StoredFoe> foes,
		List<StoredSpot> playerSpots) {

	static StoredFight of(FightView fight) {
		return new StoredFight(fight.name(), fight.begin(), fight.plan(), fight.twist(),
				fight.endings().stream().map(ending -> new StoredEnding(ending.when(), ending.text())).toList(), StoredMap.of(fight.map()),
				fight.foes().stream().map(foe -> new StoredFoe(foe.personId(), foe.name(), foe.x(), foe.y())).toList(),
				fight.playerSpots().stream().map(spot -> new StoredSpot(spot.x(), spot.y())).toList());
	}

	FightView toFight() {
		return new FightView(Missing.asEmpty(name), Missing.asEmpty(begin), Missing.asEmpty(plan), Missing.asEmpty(twist),
				Missing.toList(endings, ending -> new Ending(Missing.asEmpty(ending.when), Missing.asEmpty(ending.text))), map.toMap(),
				Missing.toList(foes, foe -> new Foe(foe.personId, Missing.asEmpty(foe.name), foe.x, foe.y)),
				Missing.toList(playerSpots, spot -> new Spot(spot.x, spot.y)));
	}

	record StoredEnding(String when, String text) {
	}

	record StoredFoe(UUID personId, String name, int x, int y) {
	}

	record StoredSpot(int x, int y) {
	}

	/** Without a picture, because a suggestion cannot bring one. */
	record StoredMap(int width, int height, Ground ground, List<StoredPiece> pieces, List<StoredRoom> rooms) {

		static StoredMap of(BattleMap map) {
			return new StoredMap(map.width(), map.height(), map.ground(), map.pieces().stream().map(StoredPiece::of).toList(),
					map.rooms().stream().map(StoredRoom::of).toList());
		}

		BattleMap toMap() {
			return new BattleMap(width, height, ground, Missing.toList(pieces, StoredPiece::toPiece), Missing.toList(rooms, StoredRoom::toRoom), null);
		}
	}

	record StoredPiece(PieceKind kind, Thing thing, int x, int y, int w, int h, PieceState state, String note, Integer variant) {

		static StoredPiece of(Piece piece) {
			return new StoredPiece(piece.kind(), piece.thing(), piece.x(), piece.y(), piece.w(), piece.h(), piece.state(), piece.note(), piece.variant());
		}

		Piece toPiece() {
			return new Piece(kind, thing, x, y, w, h, state, note, variant);
		}
	}

	record StoredRoom(String name, int x, int y, int w, int h, Ground ground, boolean unexplored, boolean raised) {

		static StoredRoom of(Room room) {
			return new StoredRoom(room.name(), room.x(), room.y(), room.w(), room.h(), room.ground(), room.unexplored(), room.raised());
		}

		Room toRoom() {
			return new Room(Missing.asEmpty(name), x, y, w, h, ground, unexplored, raised);
		}
	}
}
