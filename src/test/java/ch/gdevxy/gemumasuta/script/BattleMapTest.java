package ch.gdevxy.gemumasuta.script;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.List;
import java.util.Set;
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

		assertThat(map.nearestFree(new Spot(2, 2), Set.of())).contains(new Spot(2, 2));
		assertThat(map.nearestFree(new Spot(0, 0), Set.of()).orElseThrow().y()).isEqualTo(2);
	}

	@Test
	void solid_squares_are_used_when_nothing_else_is_left() {
		var map = new BattleMap(1, 2, Ground.TILE, List.of(new Piece(PieceKind.WALL, 0, 0, 1, 1)));

		assertThat(map.nearestFree(new Spot(0, 1), Set.of(new Spot(0, 1)))).contains(new Spot(0, 0));
		assertThat(map.nearestFree(new Spot(0, 1), Set.of(new Spot(0, 0), new Spot(0, 1)))).isEmpty();
	}

	private static BattleMap map(Piece... pieces) {
		return new BattleMap(4, 4, Ground.TILE, List.of(pieces));
	}
}
