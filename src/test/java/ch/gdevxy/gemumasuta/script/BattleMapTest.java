package ch.gdevxy.gemumasuta.script;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.List;
import java.util.Set;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;

class BattleMapTest {

	@ParameterizedTest
	@CsvSource({"WALL, false", "COVER, false", "VEHICLE, false", "WATER, false", "DOOR, true", "LIGHT, true"})
	void some_things_leave_room_to_stand(PieceKind kind, boolean room) {
		assertThat(map(new Piece(kind, 1, 1, 2, 1)).canStandOn(new Spot(2, 1))).isEqualTo(room);
	}

	@Test
	void a_piece_covers_its_own_squares_only() {
		var map = map(new Piece(PieceKind.WALL, 1, 1, 2, 1));

		assertThat(List.of(new Spot(0, 1), new Spot(3, 1), new Spot(1, 0), new Spot(1, 2))).allMatch(map::canStandOn);
	}

	@Test
	void a_door_opens_the_wall_it_is_drawn_on() {
		assertThat(map(new Piece(PieceKind.WALL, 0, 0, 4, 1), new Piece(PieceKind.DOOR, 1, 0, 1, 1)).canStandOn(new Spot(1, 0))).isTrue();
	}

	@Test
	void nobody_stands_off_the_map() {
		assertThat(map().canStandOn(new Spot(4, 0))).isFalse();
		assertThat(map().canStandOn(new Spot(0, -1))).isFalse();
	}

	@Test
	void the_nearest_free_square_is_the_wanted_one_when_possible() {
		var map = map(new Piece(PieceKind.WALL, 0, 0, 4, 2));

		assertThat(map.nearestFree(new Spot(2, 2), Set.of(), 1)).contains(new Spot(2, 2));
		assertThat(map.nearestFree(new Spot(0, 0), Set.of(), 1).orElseThrow().y()).isEqualTo(2);
	}

	@Test
	void somebody_large_needs_every_square_they_stand_on() {
		var map = map(new Piece(PieceKind.WALL, 0, 0, 4, 2));

		assertThat(map.nearestFree(new Spot(3, 1), Set.of(new Spot(4, 1)), 2)).hasValueSatisfying(spot ->
				assertThat(spot.block(2)).hasSize(4).allMatch(map::canStandOn).doesNotContain(new Spot(4, 1)));
	}

	@Test
	void solid_squares_are_used_when_nothing_else_is_left() {
		var map = new BattleMap(1, 2, Ground.TILE, List.of(new Piece(PieceKind.WALL, 0, 0, 1, 1)));

		assertThat(map.nearestFree(new Spot(0, 1), Set.of(new Spot(0, 1)), 1)).contains(new Spot(0, 0));
		assertThat(map.nearestFree(new Spot(0, 1), Set.of(new Spot(0, 0), new Spot(0, 1)), 1)).isEmpty();
	}

	@ParameterizedTest
	@CsvSource({"BROKEN, true", "ABSENT, true", "BURNING, false", ", false"})
	void what_is_destroyed_or_not_there_yet_is_in_nobodys_way(PieceState state, boolean room) {
		assertThat(map(new Piece(PieceKind.COVER, 1, 1, 1, 1).in(state)).canStandOn(new Spot(1, 1))).isEqualTo(room);
	}

	@Test
	void a_thing_only_goes_through_what_its_kind_can() {
		var door = new Piece(PieceKind.DOOR, 0, 0, 1, 1);

		assertThat(door.in(PieceState.LOCKED).possible()).isTrue();
		assertThat(door.in(PieceState.BURNING).possible()).isFalse();
		assertThat(new Piece(PieceKind.WATER, 0, 0, 1, 1).in(PieceState.BROKEN).possible()).isFalse();
		assertThat(new Piece(PieceKind.WALL, Thing.CAR, 0, 0, 1, 1, null, "", null).possible()).isFalse();
	}

	@Test
	void players_get_nothing_from_a_room_they_have_not_seen() {
		var map = new BattleMap(6, 4, Ground.TILE,
				List.of(new Piece(PieceKind.COVER, Thing.BED, 1, 1, 1, 1, null, "Grey lies here", null), new Piece(PieceKind.DOOR, null, 3, 1, 1, 1, PieceState.LOCKED, "Code 4411", null),
						new Piece(PieceKind.VEHICLE, Thing.AIRCRAFT, 4, 0, 2, 2, PieceState.ABSENT, "", null)),
				List.of(new Room("Panic room", 0, 0, 3, 4, Ground.METAL, true, true)), UUID.randomUUID());

		var seen = map.asPlayersSeeIt();

		assertThat(seen.pieces()).containsExactly(new Piece(PieceKind.DOOR, 3, 1, 1, 1));
		assertThat(seen.rooms()).containsExactly(new Room("", 0, 0, 3, 4, Ground.CONCRETE, true, false));
		assertThat(seen.pictureId()).isNull();
		assertThat(map.exploredAt(new Spot(2, 3)).asPlayersSeeIt().pieces()).extracting(Piece::thing).contains(Thing.BED);
		assertThat(map.exploredAt(new Spot(3, 3))).isEqualTo(map);
	}

	@Test
	void a_dark_room_stays_dark_inside_a_hall_everyone_has_seen() {
		var hall = new Room("Hall", 0, 0, 6, 4, Ground.WOOD, false, false);
		var vault = new Room("Vault", 3, 0, 3, 4, Ground.METAL, true, false);
		var map = new BattleMap(6, 4, Ground.TILE,
				List.of(new Piece(PieceKind.COVER, 4, 1, 1, 1), new Piece(PieceKind.COVER, 2, 2, 2, 1), new Piece(PieceKind.WALL, 2, 0, 2, 1)), List.of(hall, vault), null);

		assertThat(map.isUnexplored(new Spot(4, 1))).isTrue();
		assertThat(map.isUnexplored(new Spot(1, 1))).isFalse();
		assertThat(map.asPlayersSeeIt().pieces()).extracting(Piece::kind).containsExactly(PieceKind.WALL);
		assertThat(map.exploredAt(new Spot(4, 3)).asPlayersSeeIt().pieces()).hasSize(3);
	}

	private static BattleMap map(Piece... pieces) {
		return new BattleMap(4, 4, Ground.TILE, List.of(pieces));
	}
}
