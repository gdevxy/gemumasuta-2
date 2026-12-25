package ch.gdevxy.gemumasuta.play.adapter.out.persistence;

import ch.gdevxy.gemumasuta.play.domain.Battle;
import ch.gdevxy.gemumasuta.ruleset.GameKey;
import ch.gdevxy.gemumasuta.ruleset.GameSystem.TurnOrder;
import ch.gdevxy.gemumasuta.script.BattleMap;
import ch.gdevxy.gemumasuta.script.Ground;
import ch.gdevxy.gemumasuta.script.Piece;
import ch.gdevxy.gemumasuta.script.PieceKind;
import java.util.HashSet;
import java.util.List;
import java.util.Set;
import java.util.UUID;

/** @param lastSeenRound null in battles stored before players' turns were kept apart */
record StoredBattle(UUID scene, String game, TurnOrder turnOrder, StoredMap map, List<StoredCombatant> combatants, Set<UUID> hadTheirTurn,
		UUID turnOf, int round, UUID lastSeenTurn, Integer lastSeenRound) {

	static StoredBattle of(Battle.State state) {
		return new StoredBattle(state.scene(), state.game().value(), state.turnOrder(), StoredMap.of(state.map()),
				state.combatants().stream().map(StoredCombatant::of).toList(), state.hadTheirTurn(), state.turnOf(), state.round(),
				state.lastSeenTurn(), state.lastSeenRound());
	}

	Battle.State toState() {
		var hasSeenTurn = lastSeenRound != null;
		return new Battle.State(scene, new GameKey(game), turnOrder, map.toMap(), Missing.toList(combatants, StoredCombatant::toCombatant),
				new HashSet<>(Missing.toList(hadTheirTurn)), turnOf, round, hasSeenTurn ? lastSeenTurn : turnOf, hasSeenTurn ? lastSeenRound : round);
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
