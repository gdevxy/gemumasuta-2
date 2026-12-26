package ch.gdevxy.gemumasuta.assistant.domain.repair;

import static org.assertj.core.api.Assertions.assertThat;

import ch.gdevxy.gemumasuta.assistant.Games;
import ch.gdevxy.gemumasuta.assistant.domain.answer.Answers;
import ch.gdevxy.gemumasuta.ruleset.Battlefield.Scenery;
import ch.gdevxy.gemumasuta.script.Ground;
import ch.gdevxy.gemumasuta.script.Piece;
import ch.gdevxy.gemumasuta.script.PieceKind;
import ch.gdevxy.gemumasuta.script.Room;
import ch.gdevxy.gemumasuta.script.Thing;
import ch.gdevxy.gemumasuta.script.Spot;
import java.util.List;
import org.junit.jupiter.api.Test;

class BattlegroundTest {

	private static final Scenery SCENERY = Games.SHADOWRUN.battlefield().scenery();

	@Test
	void size_and_pieces_are_kept_within_the_limits() {
		Battleground ground = map(90, 2, piece(PieceKind.WALL, -3, 0, 200, 1), piece(PieceKind.COVER, 60, 60, 2, 2), piece(PieceKind.COVER, 5, 5, 0, 1));

		assertThat(ground.map().width()).isEqualTo(40);
		assertThat(ground.map().height()).isEqualTo(8);
		assertThat(ground.map().pieces()).containsExactly(new Piece(PieceKind.WALL, 0, 0, 40, 1));
	}

	@Test
	void nobody_stands_outside_in_a_wall_or_on_somebody_else() {
		Battleground ground = map(10, 10, piece(PieceKind.WALL, 0, 0, 10, 1));

		assertThat(ground.place(3, 0)).contains(new Spot(3, 1));
		assertThat(ground.place(3, 0)).isPresent().get().isNotEqualTo(new Spot(3, 1));
		assertThat(ground.place(99, 99)).contains(new Spot(9, 9));
	}

	@Test
	void nobody_is_locked_in_a_closed_corner() {
		Battleground ground = map(12, 12, piece(PieceKind.WALL, 0, 3, 4, 1), piece(PieceKind.WALL, 3, 0, 1, 4));

		assertThat(ground.place(1, 1).orElseThrow()).satisfies(spot -> assertThat(spot.x() > 3 || spot.y() > 3).isTrue());
	}

	@Test
	void a_door_opens_the_wall_it_is_drawn_on() {
		Battleground ground = map(12, 12, piece(PieceKind.WALL, 0, 3, 4, 1), piece(PieceKind.WALL, 3, 0, 1, 4), piece(PieceKind.DOOR, 3, 1, 1, 1));

		assertThat(ground.place(1, 1)).contains(new Spot(1, 1));
	}

	@Test
	void a_map_that_is_all_wall_has_no_room() {
		assertThat(map(10, 10, piece(PieceKind.WALL, 0, 0, 10, 10)).place(1, 1)).isEmpty();
	}

	@Test
	void unknown_things_become_plain_and_rooms_are_cut_to_the_map() {
		var raw = new Answers.BattleMap(10, 10, Ground.TILE, List.of(new Answers.Room("Vault", 8, 8, 9, 9, Ground.METAL, true), new Answers.Room("Nowhere", 20, 1, 2, 2, Ground.WOOD, false)),
				List.of(new Answers.Piece(PieceKind.COVER, "DESK", 1, 1, 2, 1), new Answers.Piece(PieceKind.COVER, "CAR", 4, 4, 1, 1), new Answers.Piece(PieceKind.WALL, null, 0, 0, 1, 1)));

		var map = Battleground.of(raw, SCENERY).map();

		assertThat(map.pieces()).extracting(Piece::thing).containsExactly(Thing.DESK, null, null);
		assertThat(map.rooms()).containsExactly(new Room("Vault", 8, 8, 2, 2, Ground.METAL, true, false));
	}

	@Test
	void what_the_game_does_not_know_is_left_out() {
		var raw = new Answers.BattleMap(10, 10, Ground.SNOW, List.of(), List.of(new Answers.Piece(PieceKind.COVER, "ALTAR", 1, 1, 2, 1),
				new Answers.Piece(PieceKind.VEHICLE, "CART", 4, 4, 3, 2)));

		var map = Battleground.of(raw, SCENERY).map();

		assertThat(map.ground()).isEqualTo(Ground.CONCRETE);
		assertThat(map.pieces()).extracting(Piece::thing).containsExactly(null, Thing.CAR);
	}

	private static Battleground map(int width, int height, Answers.Piece... pieces) {
		return Battleground.of(new Answers.BattleMap(width, height, Ground.METAL, List.of(), List.of(pieces)), SCENERY);
	}

	private static Answers.Piece piece(PieceKind kind, int x, int y, int w, int h) {
		return new Answers.Piece(kind, "", x, y, w, h);
	}
}
