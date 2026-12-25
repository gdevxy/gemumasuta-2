package ch.gdevxy.gemumasuta.script.domain;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatExceptionOfType;

import ch.gdevxy.gemumasuta.script.SessionView.BattleMap;
import ch.gdevxy.gemumasuta.script.SessionView.Foe;
import ch.gdevxy.gemumasuta.script.SessionView.Ground;
import ch.gdevxy.gemumasuta.script.SessionView.Piece;
import ch.gdevxy.gemumasuta.script.SessionView.PieceKind;
import ch.gdevxy.gemumasuta.script.SessionView.Spot;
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

	private static BattleMap map(int width, int height, Piece... pieces) {
		return new BattleMap(width, height, Ground.CONCRETE, List.of(pieces));
	}

	private static Fight fight(BattleMap map, List<Foe> foes, List<Spot> spots) {
		return new Fight("Ambush", "", "", "", List.of(), map, foes, spots);
	}
}
