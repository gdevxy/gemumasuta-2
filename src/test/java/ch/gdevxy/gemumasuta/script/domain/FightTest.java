package ch.gdevxy.gemumasuta.script.domain;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatExceptionOfType;

import ch.gdevxy.gemumasuta.script.BattleMap;
import ch.gdevxy.gemumasuta.script.Foe;
import ch.gdevxy.gemumasuta.script.Ground;
import ch.gdevxy.gemumasuta.script.Piece;
import ch.gdevxy.gemumasuta.script.PieceKind;
import ch.gdevxy.gemumasuta.script.PieceState;
import ch.gdevxy.gemumasuta.script.Room;
import ch.gdevxy.gemumasuta.script.Thing;
import ch.gdevxy.gemumasuta.script.Spot;
import ch.gdevxy.gemumasuta.shared.InvalidInputException;
import java.util.Arrays;
import java.util.List;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;

class FightTest {

	@Test
	void the_largest_map_is_40_by_30() {
		assertThat(fight(map(40, 30), List.of(), List.of()).map().width()).isEqualTo(40);
	}

	@ParameterizedTest
	@CsvSource({"41, 30", "40, 31", "0, 5", "5, 0", "-1, 5"})
	void other_sizes_are_refused(int width, int height) {
		refused(() -> fight(map(width, height), List.of(), List.of()));
	}

	@Test
	void a_piece_may_touch_the_edge() {
		assertThat(fight(map(10, 8, new Piece(PieceKind.WALL, 8, 7, 2, 1)), List.of(), List.of()).map().pieces()).hasSize(1);
	}

	@ParameterizedTest
	@CsvSource({"9, 0, 2, 1", "0, 7, 1, 2", "-1, 0, 1, 1", "0, 0, 0, 1", "1, 0, 2147483647, 1", "2147483647, 0, 1, 1"})
	void a_piece_never_leaves_the_map(int x, int y, int w, int h) {
		refused(() -> fight(map(10, 8, new Piece(PieceKind.WALL, x, y, w, h)), List.of(), List.of()));
	}

	@ParameterizedTest
	@CsvSource({"10, 0", "0, 8", "-1, 0", "0, -1"})
	void opponents_and_players_stand_on_the_map(int x, int y) {
		refused(() -> fight(map(10, 8), List.of(new Foe(UUID.randomUUID(), "Guard", x, y)), List.of()));
		refused(() -> fight(map(10, 8), List.of(), List.of(new Spot(x, y))));
	}

	@Test
	void missing_parts_are_explained_instead_of_failing() {
		refused(() -> fight(null, List.of(), List.of()));
		refused(() -> fight(new BattleMap(5, 5, null, List.of()), List.of(), List.of()));
		refused(() -> fight(map(5, 5, new Piece(null, 0, 0, 1, 1)), List.of(), List.of()));
		refused(() -> fight(map(5, 5), Arrays.asList((Foe) null), List.of()));
		refused(() -> fight(map(5, 5), List.of(new Foe(null, "Guard", 0, 0)), List.of()));
	}

	private static void refused(Runnable writing) {
		assertThatExceptionOfType(InvalidInputException.class).isThrownBy(writing::run);
	}

	@Test
	void things_and_rooms_are_kept_as_written() {
		var car = new Piece(PieceKind.VEHICLE, Thing.CAR, 1, 1, 4, 2, PieceState.BURNING, " The keys are inside ", null);
		var room = new Room("Office", 0, 0, 4, 4, Ground.WOOD, true, false);

		var map = fight(new BattleMap(10, 8, Ground.CONCRETE, List.of(car), List.of(room), null), List.of(), List.of()).map();

		assertThat(map.pieces().getFirst().thing()).isEqualTo(Thing.CAR);
		assertThat(map.pieces().getFirst().state()).isEqualTo(PieceState.BURNING);
		assertThat(map.pieces().getFirst().note()).contains("The keys are inside");
		assertThat(map.rooms()).containsExactly(room);
	}

	@Test
	void impossible_things_and_rooms_are_refused() {
		refused(() -> fight(map(10, 8, new Piece(PieceKind.WALL, Thing.CAR, 1, 1, 1, 1, null, "", null)), List.of(), List.of()));
		refused(() -> fight(map(10, 8, new Piece(PieceKind.LIGHT, 1, 1, 1, 1).in(PieceState.BURNING)), List.of(), List.of()));
		refused(() -> fight(new BattleMap(10, 8, Ground.TILE, List.of(), List.of(new Room("", 8, 0, 3, 1, Ground.TILE, false, false)), null), List.of(), List.of()));
		refused(() -> fight(new BattleMap(10, 8, Ground.TILE, List.of(), List.of(new Room("", 0, 0, 3, 1, null, false, false)), null), List.of(), List.of()));
	}

	@Test
	void a_refusal_says_what_would_be_right() {
		assertThatExceptionOfType(InvalidInputException.class)
				.isThrownBy(() -> fight(map(10, 8, new Piece(PieceKind.LIGHT, 1, 1, 1, 1).in(PieceState.BURNING)), List.of(), List.of()))
				.withMessageContainingAll("LIGHT", "NEON, FIRE", "OFF, BROKEN");
		assertThatExceptionOfType(InvalidInputException.class)
				.isThrownBy(() -> fight(map(10, 8, new Piece(PieceKind.WALL, 9, 0, 2, 1)), List.of(), List.of()))
				.withMessageContainingAll("WALL at 9, 0", "10 squares wide and 8 high");
		assertThatExceptionOfType(InvalidInputException.class)
				.isThrownBy(() -> fight(map(10, 8), List.of(), List.of(new Spot(10, 0))))
				.withMessageContainingAll("at 10, 0", "10 squares wide and 8 high");
	}

	private static BattleMap map(int width, int height, Piece... pieces) {
		return new BattleMap(width, height, Ground.CONCRETE, List.of(pieces));
	}

	private static Fight fight(BattleMap map, List<Foe> foes, List<Spot> spots) {
		return Fight.written("Ambush", "", "", "", List.of(), map, foes, spots);
	}
}
