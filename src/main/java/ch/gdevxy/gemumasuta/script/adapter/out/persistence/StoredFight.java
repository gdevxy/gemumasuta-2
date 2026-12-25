package ch.gdevxy.gemumasuta.script.adapter.out.persistence;

import ch.gdevxy.gemumasuta.script.BattleMap;
import ch.gdevxy.gemumasuta.script.Ending;
import ch.gdevxy.gemumasuta.script.Foe;
import ch.gdevxy.gemumasuta.script.Ground;
import ch.gdevxy.gemumasuta.script.Piece;
import ch.gdevxy.gemumasuta.script.PieceKind;
import ch.gdevxy.gemumasuta.script.Spot;
import ch.gdevxy.gemumasuta.script.domain.Fight;
import java.util.List;
import java.util.UUID;

record StoredFight(String name, String begin, String plan, String twist, List<StoredEnding> endings, StoredMap map, List<StoredFoe> foes,
		List<StoredSpot> playerSpots) {

	static StoredFight of(Fight fight) {
		return new StoredFight(fight.name(), fight.begin(), fight.plan(), fight.twist(),
				fight.endings().stream().map(ending -> new StoredEnding(ending.when(), ending.text())).toList(), StoredMap.of(fight.map()),
				fight.foes().stream().map(foe -> new StoredFoe(foe.personId(), foe.name(), foe.x(), foe.y())).toList(),
				fight.playerSpots().stream().map(spot -> new StoredSpot(spot.x(), spot.y())).toList());
	}

	Fight toFight() {
		return new Fight(name, begin, plan, twist,
				Missing.toList(endings, ending -> new Ending(ending.when, ending.text)), map.toMap(),
				Missing.toList(foes, foe -> new Foe(foe.personId, foe.name, foe.x, foe.y)),
				Missing.toList(playerSpots, spot -> new Spot(spot.x, spot.y)));
	}

	record StoredEnding(String when, String text) {
	}

	record StoredFoe(UUID personId, String name, int x, int y) {
	}

	record StoredSpot(int x, int y) {
	}

	record StoredMap(int width, int height, Ground ground, List<StoredPiece> pieces) {

		static StoredMap of(BattleMap map) {
			return new StoredMap(map.width(), map.height(), map.ground(), map.pieces().stream()
					.map(piece -> new StoredPiece(piece.kind(), piece.x(), piece.y(), piece.w(), piece.h())).toList());
		}

		BattleMap toMap() {
			return new BattleMap(width, height, ground, Missing.toList(pieces,
					piece -> new Piece(piece.kind, piece.x, piece.y, piece.w, piece.h)));
		}
	}

	record StoredPiece(PieceKind kind, int x, int y, int w, int h) {
	}
}
