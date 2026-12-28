package ch.gdevxy.gemumasuta.play.domain;

import static ch.gdevxy.gemumasuta.play.domain.Stage.DOCK;
import static ch.gdevxy.gemumasuta.play.domain.Stage.GUARD;
import static ch.gdevxy.gemumasuta.play.domain.Stage.MAP;
import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatExceptionOfType;
import static org.assertj.core.api.Assertions.tuple;

import ch.gdevxy.gemumasuta.ruleset.CombatProfile;
import ch.gdevxy.gemumasuta.ruleset.CombatProfile.Initiative;
import ch.gdevxy.gemumasuta.ruleset.GameSystem.TurnOrder;
import ch.gdevxy.gemumasuta.script.BattleMap;
import ch.gdevxy.gemumasuta.script.Foe;
import ch.gdevxy.gemumasuta.script.Ground;
import ch.gdevxy.gemumasuta.script.Piece;
import ch.gdevxy.gemumasuta.script.PieceKind;
import ch.gdevxy.gemumasuta.script.SessionView.FightView;
import ch.gdevxy.gemumasuta.script.Spot;
import ch.gdevxy.gemumasuta.shared.GmId;
import ch.gdevxy.gemumasuta.shared.InvalidInputException;
import ch.gdevxy.gemumasuta.world.WorldView.PlayerView;
import java.util.ArrayDeque;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.stream.IntStream;
import org.junit.jupiter.api.Test;

class MusterTest {

	private static final String[] SEVEN = {"A", "B", "C", "D", "E", "F", "G"};

	@Test
	void opponents_and_players_take_their_places() {
		var battle = begin(TurnOrder.INITIATIVE, Stage.ambush(), "Ana", "Bo");

		assertThat(battle.combatants()).extracting(Combatant::name).containsExactly("Ana", "Bo", "Left guard", "Mage");
		assertThat(battle.combatants()).extracting(c -> new Spot(c.x(), c.y()))
				.containsExactly(new Spot(1, 3), new Spot(1, 4), new Spot(7, 3), new Spot(8, 4));
		assertThat(battle.combatants().getLast().damage()).isEqualTo(Map.of("physical", 0, "stun", 0));
		assertThat(battle.round()).isEqualTo(1);
		assertThat(battle.turnOf()).isNull();
	}

	@Test
	void players_bring_their_portrait_and_whoever_is_nobody_yet_stays_away() {
		var ana = new PlayerView(UUID.randomUUID(), "Ana", UUID.randomUUID());
		var nameless = new PlayerView(UUID.randomUUID(), "", UUID.randomUUID());
		var story = Stage.story(List.of(new PlayerView(UUID.randomUUID(), "", null), ana, nameless));

		var battle = new Muster(Stage.game(TurnOrder.CALLED), _ -> Stage.PROFILE, _ -> 1).begin(evening(story), story.scene(DOCK), story);

		assertThat(battle.combatants()).filteredOn(Combatant::player).extracting(Combatant::name, Combatant::playerId, Combatant::portraitId)
				.containsExactly(tuple("Ana", ana.id(), ana.portraitId()), tuple("Player 2", nameless.id(), nameless.portraitId()));
	}

	@Test
	void each_opponent_rolls_initiative_and_players_say_theirs() {
		var rolls = new ArrayDeque<>(List.of(3, 4, 6, 6));
		var story = Stage.story("Ana");

		var battle = new Muster(Stage.game(TurnOrder.INITIATIVE), _ -> Stage.PROFILE, _ -> rolls.pop()).begin(evening(story), story.scene(DOCK), story);

		assertThat(battle.combatants()).extracting(Combatant::initiative).containsExactly(null, 15, 20);
		assertThat(battle.inTurnOrder()).extracting(Combatant::name).containsExactly("Mage", "Left guard", "Ana");
	}

	@Test
	void identical_creatures_share_one_roll() {
		var twenty = new CombatProfile(Stage.PROFILE.tracks(), new Initiative(2, 1, 20, true), List.of(), 2, false);
		var fight = Stage.fight(Stage.MAP, List.of(new Foe(Stage.GUARD, "One", 2, 3), new Foe(Stage.GUARD, "Two", 5, 3), new Foe(Stage.MAGE, "", 7, 5)),
				List.of(new Spot(1, 6)));
		var rolls = new ArrayDeque<>(List.of(17, 4));
		var story = Stage.story("Ana");

		var battle = new Muster(Stage.game(TurnOrder.INITIATIVE), _ -> twenty, sides -> sides == 20 ? rolls.pop() : 0)
				.begin(evening(story), Stage.scene(DOCK, "The dock", fight), story);

		assertThat(battle.combatants()).extracting(Combatant::initiative).containsExactly(null, 19, 19, 6);
		assertThat(battle.combatants().stream().flatMap(Combatant::squares)).hasSize(13).doesNotHaveDuplicates();
	}

	@Test
	void a_latecomer_acts_with_its_kind() {
		var twenty = new CombatProfile(Stage.PROFILE.tracks(), new Initiative(2, 1, 20, true), List.of(), 1, false);
		var rolls = new ArrayDeque<>(List.of(17, 4, 9));
		var story = Stage.story("Ana");
		var muster = new Muster(Stage.game(TurnOrder.INITIATIVE), _ -> twenty, sides -> sides == 20 ? rolls.pop() : 0);
		var battle = muster.begin(evening(story), story.scene(DOCK), story);

		var guard = muster.latecomer(story.findPerson(Stage.GUARD).orElseThrow(), "Third guard", Side.FOES, battle);

		assertThat(guard.initiative()).isEqualTo(19);
	}

	@Test
	void a_latecomer_cannot_have_an_endless_name() {
		var story = Stage.story("Ana");
		var muster = new Muster(Stage.game(TurnOrder.INITIATIVE), _ -> Stage.PROFILE, _ -> 1);
		var battle = muster.begin(evening(story), story.scene(DOCK), story);
		var guard = story.findPerson(Stage.GUARD).orElseThrow();

		assertThatExceptionOfType(InvalidInputException.class).isThrownBy(() -> muster.latecomer(guard, "x".repeat(301), Side.FOES, battle));
	}

	@Test
	void nobody_rolls_when_the_game_master_calls_the_turns() {
		assertThat(begin(TurnOrder.CALLED, Stage.ambush(), "Ana").combatants()).extracting(Combatant::initiative).containsOnlyNulls();
	}

	@Test
	void more_players_than_places_still_get_a_square_each() {
		assertOneSquareEach(begin(TurnOrder.INITIATIVE, Stage.ambush(), SEVEN));
	}

	@Test
	void missing_or_occupied_places_are_no_problem() {
		assertOneSquareEach(begin(TurnOrder.INITIATIVE, Stage.fight(MAP, List.of(), List.of()), SEVEN));
		assertOneSquareEach(begin(TurnOrder.INITIATIVE,
				Stage.fight(MAP, List.of(new Foe(GUARD, "", 9, 7), new Foe(GUARD, "", 9, 7)), List.of(new Spot(9, 7), new Spot(9, 7))), SEVEN));
	}

	@Test
	void people_moved_aside_do_not_end_up_in_a_wall() {
		var battle = begin(TurnOrder.INITIATIVE, Stage.fight(MAP, List.of(), List.of(new Spot(0, 1))), SEVEN);

		assertThat(battle.combatants()).extracting(Combatant::y).doesNotContain(0);
	}

	@Test
	void nobody_starts_inside_something_solid() {
		var pieces = List.of(new Piece(PieceKind.WALL, 0, 0, 10, 2), new Piece(PieceKind.COVER, 4, 4, 2, 1), new Piece(PieceKind.DOOR, 9, 1, 1, 1));
		var map = new BattleMap(10, 8, Ground.CONCRETE, pieces);

		var withoutSpots = begin(TurnOrder.INITIATIVE, Stage.fight(map, List.of(), List.of()), "Ana");
		var withSpots = begin(TurnOrder.INITIATIVE, Stage.fight(map, List.of(new Foe(GUARD, "", 4, 4)), List.of(new Spot(5, 1), new Spot(9, 1))), "Ana", "Bo");

		assertThat(withoutSpots.combatants()).allMatch(c -> map.canStandOn(new Spot(c.x(), c.y())));
		assertThat(withSpots.combatants()).allMatch(c -> map.canStandOn(new Spot(c.x(), c.y())));
		assertThat(withSpots.combatants().get(1)).extracting(Combatant::x, Combatant::y).containsExactly(9, 1);
	}

	@Test
	void a_map_too_small_for_everyone_still_works() {
		var closet = new BattleMap(1, 2, Ground.WOOD, List.of());

		assertThat(begin(TurnOrder.INITIATIVE, Stage.fight(closet, List.of(), List.of()), SEVEN).combatants()).hasSize(7);
	}

	@Test
	void a_scene_without_a_fight_cannot_start_one() {
		assertThatExceptionOfType(InvalidInputException.class).isThrownBy(() -> begin(TurnOrder.INITIATIVE, null, "Ana"));
	}

	@Test
	void table_codes_are_long_url_safe_and_never_the_same() {
		var codes = IntStream.range(0, 100).mapToObj(_ -> begin(TurnOrder.CALLED, Stage.ambush()).tableCode()).toList();

		assertThat(codes).doesNotHaveDuplicates().allMatch(code -> code.matches("[A-Za-z0-9_-]{32}"));
	}

	private static void assertOneSquareEach(Battle battle) {
		assertThat(battle.combatants()).extracting(c -> new Spot(c.x(), c.y())).doesNotHaveDuplicates()
				.allMatch(square -> square.x() >= 0 && square.x() < 10 && square.y() >= 0 && square.y() < 8);
	}

	private static Battle begin(TurnOrder order, FightView fight, String... players) {
		var story = Stage.story(players);
		return new Muster(Stage.game(order), _ -> Stage.PROFILE, _ -> 1).begin(evening(story), Stage.scene(DOCK, "The dock", fight), story);
	}

	private static Evening evening(Story story) {
		return Evening.begin(new GmId(UUID.randomUUID()), story.session().campaignId(), story.session().id());
	}

	@Test
	void an_ally_comes_in_beside_the_players_for_everybody_to_see() {
		var story = Stage.story("Ana");
		var muster = new Muster(Stage.game(TurnOrder.INITIATIVE), _ -> Stage.PROFILE, _ -> 1);
		var battle = muster.begin(evening(story), Stage.scene(DOCK, "The dock", Stage.ambush()), story);
		var ana = battle.combatants().getFirst();

		var ally = muster.latecomer(story.findPerson(GUARD).orElseThrow(), "", Side.PLAYERS, battle);

		assertThat(ally.ally()).isTrue();
		assertThat(ally.hidden()).isFalse();
		assertThat(ally.distanceTo(ana)).isEqualTo(1);
	}
}
