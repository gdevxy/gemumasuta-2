package ch.gdevxy.gemumasuta.play.adapter.out.persistence;

import ch.gdevxy.gemumasuta.play.domain.Area;
import ch.gdevxy.gemumasuta.play.domain.Battle;
import ch.gdevxy.gemumasuta.play.domain.Side;
import ch.gdevxy.gemumasuta.ruleset.GameKey;
import ch.gdevxy.gemumasuta.ruleset.GameSystem.TurnOrder;
import ch.gdevxy.gemumasuta.script.BattleMap;
import ch.gdevxy.gemumasuta.script.Ground;
import ch.gdevxy.gemumasuta.script.Piece;
import ch.gdevxy.gemumasuta.script.PieceKind;
import ch.gdevxy.gemumasuta.script.PieceState;
import ch.gdevxy.gemumasuta.script.Room;
import ch.gdevxy.gemumasuta.script.Thing;
import java.util.HashSet;
import java.util.List;
import java.util.Set;
import java.util.UUID;

/** @param lastSeenRound null in battles stored before players' turns were kept apart */
record StoredBattle(UUID scene, String game, TurnOrder turnOrder, StoredMap map, List<StoredCombatant> combatants, Set<UUID> hadTheirTurn,
		UUID turnOf, int round, UUID lastSeenTurn, Integer lastSeenRound, Side firstSide, Integer pool, List<StoredArea> areas) {

	static StoredBattle of(Battle.State state) {
		return new StoredBattle(state.scene(), state.game().value(), state.turnOrder(), StoredMap.of(state.map()),
				state.combatants().stream().map(StoredCombatant::of).toList(), state.hadTheirTurn(), state.turnOf(), state.round(),
				state.lastSeenTurn(), state.lastSeenRound(), state.firstSide(), state.pool(),
				state.areas().stream().map(StoredArea::of).toList());
	}

	Battle.State toState() {
		var hasSeenTurn = lastSeenRound != null;
		return new Battle.State(scene, new GameKey(game), turnOrder, map.toMap(), Missing.toList(combatants, StoredCombatant::toCombatant),
				new HashSet<>(Missing.toList(hadTheirTurn)), turnOf, round, hasSeenTurn ? lastSeenTurn : turnOf, hasSeenTurn ? lastSeenRound : round,
				firstSide, pool == null ? 0 : pool, Missing.toList(areas, StoredArea::toArea));
	}

	record StoredArea(UUID id, String name, Area.Shape shape, double x, double y, int size, int width, int angle) {

		static StoredArea of(Area area) {
			return new StoredArea(area.id(), area.name(), area.shape(), area.x(), area.y(), area.size(), area.width(), area.angle());
		}

		Area toArea() {
			return new Area(id, name, shape, x, y, size, width, angle);
		}
	}

	record StoredMap(int width, int height, Ground ground, List<StoredPiece> pieces, List<StoredRoom> rooms, UUID pictureId) {

		static StoredMap of(BattleMap map) {
			return new StoredMap(map.width(), map.height(), map.ground(), map.pieces().stream().map(StoredPiece::of).toList(),
					map.rooms().stream().map(StoredRoom::of).toList(), map.pictureId());
		}

		BattleMap toMap() {
			return new BattleMap(width, height, ground, Missing.toList(pieces, StoredPiece::toPiece), Missing.toList(rooms, StoredRoom::toRoom), pictureId);
		}
	}

	/** @param thing null, like state, note and variant, in maps stored before things had a look of their own */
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
			return new Room(name, x, y, w, h, ground, unexplored, raised);
		}
	}
}
