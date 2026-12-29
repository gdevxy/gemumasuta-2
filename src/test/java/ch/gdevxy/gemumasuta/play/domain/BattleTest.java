package ch.gdevxy.gemumasuta.play.domain;

import ch.gdevxy.gemumasuta.ruleset.CombatProfile.DamageTrack;
import ch.gdevxy.gemumasuta.ruleset.CombatProfile;
import static ch.gdevxy.gemumasuta.play.domain.Stage.DOCK;
import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatExceptionOfType;

import ch.gdevxy.gemumasuta.ruleset.GameSystem.TurnOrder;
import ch.gdevxy.gemumasuta.script.BattleMap;
import ch.gdevxy.gemumasuta.script.Ground;
import ch.gdevxy.gemumasuta.script.PieceState;
import ch.gdevxy.gemumasuta.script.Room;
import ch.gdevxy.gemumasuta.script.Spot;
import ch.gdevxy.gemumasuta.shared.GmId;
import ch.gdevxy.gemumasuta.shared.InvalidInputException;
import ch.gdevxy.gemumasuta.shared.NotFoundException;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.stream.IntStream;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import tools.jackson.databind.json.JsonMapper;

class BattleTest {

	private final Battle battle = begin(TurnOrder.INITIATIVE);
	private final Battle called = begin(TurnOrder.CALLED);

	@Test
	void the_highest_score_goes_first_and_missing_scores_last() {
		scores(battle, null, 12, 9, 15);

		assertThat(battle.inTurnOrder()).extracting(Combatant::name).containsExactly("Mage", "Bo", "Left guard", "Ana");
		assertThat(turns(battle, 5)).containsExactly("Mage 1", "Bo 1", "Left guard 1", "Ana 1", "Mage 2");
	}

	@Test
	void equal_scores_put_players_in_front() {
		scores(battle, 10, 10, 10, 10);

		assertThat(battle.inTurnOrder()).extracting(Combatant::name).containsExactly("Ana", "Bo", "Left guard", "Mage");
	}

	@Test
	void those_who_are_out_are_skipped() {
		scores(battle, 20, 15, 10, 5);
		battle.setOut(id(battle, "Bo"), true);
		battle.setOut(id(battle, "Mage"), true);

		assertThat(turns(battle, 4)).containsExactly("Ana 1", "Left guard 1", "Ana 2", "Left guard 2");
	}

	@Test
	void the_last_one_standing_keeps_acting() {
		scores(battle, 20, 15, 10, 5);
		for (var name : List.of("Bo", "Left guard", "Mage")) {
			battle.setOut(id(battle, name), true);
		}

		assertThat(turns(battle, 3)).containsExactly("Ana 1", "Ana 2", "Ana 3");
	}

	@Test
	void with_everybody_out_it_is_nobodys_turn_until_someone_is_back() {
		scores(battle, 20, 15, 10, 5);
		battle.nextTurn();
		battle.combatants().stream().map(Combatant::id).toList().forEach(id -> battle.setOut(id, true));

		battle.nextTurn();
		battle.nextTurn();
		assertThat(battle.turnOf()).isNull();
		assertThat(battle.round()).isEqualTo(1);

		battle.setOut(id(battle, "Bo"), false);
		assertThat(turns(battle, 2)).containsExactly("Bo 1", "Bo 2");
	}

	@Test
	void a_new_score_never_changes_whose_turn_it_is() {
		scores(battle, 20, 15, 10, 5);
		battle.nextTurn();
		battle.nextTurn();

		battle.setInitiative(id(battle, "Bo"), 1);
		battle.setInitiative(id(battle, "Mage"), 99);

		assertThat(battle.turnOf()).isEqualTo(id(battle, "Bo"));
		assertThat(battle.round()).isEqualTo(1);
	}

	@Test
	void everybody_acts_once_per_round_even_when_scores_change() {
		scores(battle, 20, 15, 10, 5);
		battle.nextTurn();
		battle.nextTurn();
		battle.setInitiative(id(battle, "Bo"), 1);
		battle.setInitiative(id(battle, "Mage"), 99);

		assertThat(turns(battle, 6)).containsExactly("Mage 1", "Left guard 1", "Mage 2", "Ana 2", "Left guard 2", "Bo 2");
	}

	@Test
	void the_game_master_calls_the_turns_in_games_without_initiative() {
		called.giveTurnTo(id(called, "Mage"));
		called.giveTurnTo(id(called, "Mage"));
		called.giveTurnTo(id(called, "Ana"));
		called.giveTurnTo(id(called, "Bo"));
		called.giveTurnTo(id(called, "Left guard"));
		assertThat(called.round()).isEqualTo(1);

		called.giveTurnTo(id(called, "Bo"));

		assertThat(called.round()).isEqualTo(2);
		assertThat(called.turnOf()).isEqualTo(id(called, "Bo"));
	}

	@Test
	void the_last_to_act_can_be_chosen_to_open_the_next_round() {
		turns(called, 4);
		assertThat(called.turnOf()).isEqualTo(id(called, "Mage"));

		called.giveTurnTo(id(called, "Mage"));

		assertThat(called.round()).isEqualTo(2);
		assertThat(turns(called, 1)).containsExactly("Ana 2");
	}

	@Test
	void next_offers_someone_who_has_not_acted_in_games_without_initiative() {
		called.giveTurnTo(id(called, "Bo"));

		assertThat(turns(called, 4)).containsExactly("Ana 1", "Left guard 1", "Mage 1", "Ana 2");
	}

	@Test
	void turns_follow_the_way_of_the_game() {
		called.setOut(id(called, "Bo"), true);

		refused(() -> called.giveTurnTo(id(called, "Bo")));
		refused(() -> called.setInitiative(id(called, "Ana"), 10));
		refused(() -> battle.giveTurnTo(id(battle, "Ana")));
	}

	@ParameterizedTest
	@CsvSource({"0, 0, UNHURT", "1, 0, HURT", "5, 5, HURT", "6, 0, BADLY_HURT", "1, 6, BADLY_HURT", "9, 0, BADLY_HURT", "10, 0, OUT", "0, 9, OUT"})
	void the_worst_track_decides_the_condition(int physical, int stun, Condition condition) {
		var guard = id(battle, "Left guard");
		battle.damage(guard, "physical", physical);
		battle.damage(guard, "stun", stun);

		assertThat(combatant(battle, "Left guard").condition()).isEqualTo(condition);
		assertThat(combatant(battle, "Left guard").out()).isEqualTo(condition == Condition.OUT);
	}

	@Test
	void healing_brings_someone_back() {
		var guard = id(battle, "Left guard");
		battle.damage(guard, "physical", 10);
		battle.damage(guard, "physical", 0);

		assertThat(combatant(battle, "Left guard").condition()).isEqualTo(Condition.UNHURT);
	}

	@Test
	void the_game_master_overrules_the_damage() {
		var guard = id(battle, "Left guard");
		battle.damage(guard, "physical", 10);
		battle.setOut(guard, false);
		assertThat(combatant(battle, "Left guard").condition()).isEqualTo(Condition.BADLY_HURT);

		battle.damage(guard, "physical", 3);
		battle.damage(guard, "physical", 10);
		assertThat(combatant(battle, "Left guard").out()).isTrue();
	}

	@Test
	void someone_put_out_by_hand_stays_out_when_treated() {
		var guard = id(battle, "Left guard");
		battle.damage(guard, "physical", 3);
		battle.setOut(guard, true);
		battle.damage(guard, "physical", 0);

		assertThat(combatant(battle, "Left guard").out()).isTrue();
	}

	@Test
	void damage_fits_the_tracks_of_the_opponent() {
		refused(() -> battle.damage(id(battle, "Left guard"), "physical", 11));
		refused(() -> battle.damage(id(battle, "Left guard"), "physical", -1));
		refused(() -> battle.damage(id(battle, "Left guard"), "pride", 1));
		refused(() -> battle.damage(id(battle, "Ana"), "physical", 1));
	}

	@Test
	void nobody_leaves_the_map() {
		battle.move(id(battle, "Ana"), 9, 7);
		assertThat(combatant(battle, "Ana")).extracting(Combatant::x, Combatant::y).containsExactly(9, 7);

		refused(() -> battle.move(id(battle, "Ana"), 10, 7));
		refused(() -> battle.move(id(battle, "Ana"), 9, 8));
		refused(() -> battle.move(id(battle, "Ana"), -1, 0));
	}

	@Test
	void strangers_are_not_found() {
		assertThatExceptionOfType(NotFoundException.class).isThrownBy(() -> battle.move(UUID.randomUUID(), 1, 1));
		assertThatExceptionOfType(NotFoundException.class).isThrownBy(() -> battle.hide(null, true));
	}

	@Test
	void players_find_no_trace_of_someone_hidden() {
		var mage = id(battle, "Mage");
		battle.hide(mage, true);

		var view = battle.asPlayersSeeIt();
		var sent = JsonMapper.builder().build().writeValueAsString(view);

		assertThat(view.tokens()).extracting(TableView.Token::name).containsExactly("Ana", "Bo", "Left guard");
		assertThat(sent).contains("Left guard").doesNotContain("Mage", mage.toString(), Stage.MAGE.toString());
	}

	@ParameterizedTest
	@CsvSource({"20", "4", "1"})
	void players_never_notice_the_turn_of_someone_hidden(int mageScore) {
		scores(battle, 5, 3, 2, mageScore);
		var mage = id(battle, "Mage");
		battle.hide(mage, true);

		var turnsSeen = new ArrayList<String>();
		for (var i = 0; i < 12; i++) {
			var before = battle.asPlayersSeeIt();
			battle.nextTurn();
			var after = battle.asPlayersSeeIt();
			if (mage.equals(battle.turnOf())) {
				assertThat(after).isEqualTo(before);
			} else {
				turnsSeen.add(nameOf(battle, after.turnOf()) + " " + after.round());
			}
		}

		assertThat(turnsSeen).containsExactly("Ana 1", "Bo 1", "Left guard 1", "Ana 2", "Bo 2", "Left guard 2", "Ana 3", "Bo 3", "Left guard 3");
	}

	@Test
	void players_never_notice_that_only_someone_hidden_is_left() {
		scores(battle, 5, 3, 2, 20);
		battle.hide(id(battle, "Mage"), true);
		battle.nextTurn();
		battle.nextTurn();
		for (var name : List.of("Ana", "Bo", "Left guard")) {
			battle.setOut(id(battle, name), true);
		}
		var before = battle.asPlayersSeeIt();

		battle.nextTurn();
		battle.nextTurn();
		battle.setOut(id(battle, "Mage"), true);
		battle.nextTurn();

		assertThat(battle.asPlayersSeeIt()).isEqualTo(before);
	}

	@Test
	void someone_who_steps_out_of_hiding_is_seen_taking_the_turn() {
		scores(battle, 5, 3, 2, 20);
		var mage = id(battle, "Mage");
		battle.hide(mage, true);
		turns(battle, 5);

		battle.hide(mage, false);
		assertThat(battle.asPlayersSeeIt()).extracting(TableView::turnOf, TableView::round).containsExactly(mage, 2);

		battle.hide(mage, true);
		assertThat(battle.asPlayersSeeIt().turnOf()).isNull();
	}


	@Test
	void players_see_no_numbers_and_no_sheet() {
		scores(battle, 71, 72, 73, 74);
		battle.damage(id(battle, "Left guard"), "physical", 7);

		var sent = JsonMapper.builder().build().writeValueAsString(battle.asPlayersSeeIt());

		assertThat(sent).contains("BADLY_HURT")
				.doesNotContain("initiative", "damage", "physical", "Pistol", "hidden", ":71", ":72", ":73", ":74", Stage.GUARD.toString());
	}

	@Test
	void what_someone_hidden_does_changes_nothing_for_players() {
		battle.hide(id(battle, "Mage"), true);
		var before = battle.asPlayersSeeIt();

		battle.move(id(battle, "Mage"), 5, 5);
		battle.damage(id(battle, "Mage"), "stun", 9);
		battle.setInitiative(id(battle, "Mage"), 50);

		assertThat(battle.asPlayersSeeIt()).isEqualTo(before);
	}

	@Test
	void the_order_of_tokens_does_not_give_the_scores_away() {
		var before = battle.asPlayersSeeIt();

		scores(battle, 1, 2, 3, 4);

		assertThat(battle.asPlayersSeeIt()).isEqualTo(before);
	}

	@Test
	void a_room_stays_dark_for_players_until_one_of_them_walks_in() {
		var battle = beginOn(new Room("Vault", 6, 2, 4, 4, Ground.METAL, true, false));
		assertThat(battle.asPlayersSeeIt().tokens()).extracting(TableView.Token::name).containsExactly("Ana", "Bo");

		battle.move(id(battle, "Left guard"), 7, 4);
		assertThat(battle.map().rooms().getFirst().unexplored()).isTrue();
		battle.move(id(battle, "Ana"), 6, 5);

		assertThat(battle.map().rooms().getFirst().unexplored()).isFalse();
		assertThat(battle.asPlayersSeeIt().tokens()).hasSize(4);
		battle.setUnexplored(0, true);
		assertThat(battle.map().rooms().getFirst().unexplored()).isFalse();
	}

	@Test
	void players_never_notice_the_turn_of_someone_in_the_dark() {
		var battle = beginOn(new Room("Vault", 6, 2, 4, 4, Ground.METAL, true, false));
		scores(battle, 5, 3, 20, 19);
		var before = battle.asPlayersSeeIt();

		battle.nextTurn();
		assertThat(battle.asPlayersSeeIt()).isEqualTo(before);

		battle.setUnexplored(0, false);
		assertThat(battle.asPlayersSeeIt().turnOf()).isEqualTo(id(battle, "Left guard"));
	}

	@Test
	void players_start_in_a_room_they_can_see() {
		assertThat(beginOn(new Room("Hall", 0, 1, 5, 6, Ground.WOOD, true, false)).map().unexploredRooms()).isEmpty();
	}

	@Test
	void things_change_during_the_fight() {
		battle.changeThing(0, PieceState.BROKEN);
		assertThat(battle.asPlayersSeeIt().map().pieces().getFirst().state()).isEqualTo(PieceState.BROKEN);

		battle.changeThing(0, null);
		assertThat(battle.map()).isEqualTo(Stage.MAP);
		refused(() -> battle.changeThing(0, PieceState.OPEN));
		assertThatExceptionOfType(NotFoundException.class).isThrownBy(() -> battle.changeThing(1, PieceState.BROKEN));
		assertThatExceptionOfType(NotFoundException.class).isThrownBy(() -> battle.setUnexplored(-1, true));
	}

	@Test
	void sides_take_turns_and_the_rest_follows_when_one_side_is_done() {
		var battle = begin(TurnOrder.SIDES);
		assertThat(battle.nextSide()).isNull();

		battle.giveTurnTo(id(battle, "Mage"));
		assertThat(battle.nextSide()).isEqualTo(Side.PLAYERS);
		battle.giveTurnTo(id(battle, "Ana"));
		assertThat(battle.nextSide()).isEqualTo(Side.FOES);
		battle.setOut(id(battle, "Left guard"), true);
		assertThat(battle.nextSide()).isEqualTo(Side.PLAYERS);
	}

	@Test
	void the_side_that_began_the_fight_begins_every_round() {
		var battle = begin(TurnOrder.SIDES);
		List.of("Mage", "Ana", "Left guard", "Bo").forEach(name -> battle.giveTurnTo(id(battle, name)));

		assertThat(battle.nextSide()).isEqualTo(Side.FOES);
	}

	@Test
	void one_blow_hurts_several_people_each_for_their_own_amount() {
		battle.hurt("physical", Map.of(id(battle, "Left guard"), 4, id(battle, "Mage"), 99), Harm.LIGHTER);

		assertThat(find(battle, "Left guard").damage()).containsEntry("physical", 4);
		assertThat(find(battle, "Mage").damage()).containsEntry("physical", 10);
		assertThat(find(battle, "Mage").out()).isTrue();

		battle.hurt("physical", Map.of(id(battle, "Left guard"), -9), Harm.LIGHTER);
		assertThat(find(battle, "Left guard").damage()).containsEntry("physical", 0);
	}

	@Test
	void a_squad_takes_its_turn_together() {
		var battle = squadOf(3);
		battle.giveTurnTo(id(battle, "Reaver 2"));

		assertThat(battle.nextSide()).isEqualTo(Side.PLAYERS);
		battle.giveTurnTo(id(battle, "Ana"));
		assertThat(battle.nextSide()).isEqualTo(Side.PLAYERS);
	}

	@Test
	void a_blow_too_big_for_one_of_a_squad_goes_on_to_the_nearest() {
		var battle = squadOf(3);
		battle.hurt("stamina", Map.of(id(battle, "Reaver 1"), 9), Harm.LIGHTER);

		assertThat(find(battle, "Reaver 1").out()).isTrue();
		assertThat(find(battle, "Reaver 2").out()).isTrue();
		assertThat(find(battle, "Reaver 3").damage()).containsEntry("stamina", 1);
	}

	@Test
	void a_blow_ends_with_a_squad_that_cannot_take_any_more() {
		var battle = squadOf(2);
		battle.hurt("stamina", Map.of(id(battle, "Reaver 1"), 8), Harm.LIGHTER);
		battle.setOut(id(battle, "Reaver 1"), false);
		battle.setOut(id(battle, "Reaver 2"), false);

		battle.hurt("stamina", Map.of(id(battle, "Reaver 1"), 9), Harm.LIGHTER);

		assertThat(find(battle, "Reaver 2").damage()).containsEntry("stamina", 4);
	}

	@Test
	void a_blow_on_several_of_a_squad_stays_with_them() {
		var battle = squadOf(3);
		battle.hurt("stamina", Map.of(id(battle, "Reaver 1"), 9, id(battle, "Reaver 2"), 9), Harm.LIGHTER);

		assertThat(find(battle, "Reaver 3").condition()).isEqualTo(Condition.UNHURT);
	}

	@Test
	void a_blow_that_cannot_hurt_one_of_them_hurts_nobody() {
		var blows = Map.of(id(battle, "Left guard"), 4, id(battle, "Ana"), 4);

		assertThatExceptionOfType(InvalidInputException.class).isThrownBy(() -> battle.hurt("physical", blows, Harm.LIGHTER));
		assertThat(find(battle, "Left guard").damage()).containsEntry("physical", 0);
	}

	@Test
	void players_and_opponents_carry_conditions_that_the_table_sees() {
		battle.mark(id(battle, "Ana"), "Prone", true);
		battle.mark(id(battle, "Ana"), " prone ", true);
		battle.mark(id(battle, "Mage"), "Stunned", true);
		battle.mark(id(battle, "Mage"), "stunned", false);

		assertThat(find(battle, "Ana").marks()).containsExactly("prone");
		assertThat(find(battle, "Mage").marks()).isEmpty();
		assertThat(battle.asPlayersSeeIt().tokens()).filteredOn(token -> token.name().equals("Ana")).singleElement()
				.satisfies(token -> assertThat(token.marks()).containsExactly("prone"));
	}

	@Test
	void the_pool_never_goes_below_nothing() {
		battle.setPool(7);

		assertThat(battle.pool()).isEqualTo(7);
		assertThatExceptionOfType(InvalidInputException.class).isThrownBy(() -> battle.setPool(-1));
	}

	@Test
	void a_latecomer_is_hidden_and_stands_where_nobody_else_does() {
		var story = Stage.story("Ana", "Bo");
		var before = battle.combatants().stream().map(c -> new Spot(c.x(), c.y())).toList();
		battle.join(new Muster(Stage.game(TurnOrder.INITIATIVE), _ -> Stage.PROFILE, _ -> 1)
				.latecomer(story.findPerson(Stage.GUARD).orElseThrow(), "Third guard", Side.FOES, battle));

		var latecomer = find(battle, "Third guard");
		assertThat(latecomer.hidden()).isTrue();
		assertThat(latecomer.initiative()).isEqualTo(10);
		assertThat(before).doesNotContain(new Spot(latecomer.x(), latecomer.y()));
	}

	@Test
	void opponents_can_leave_and_players_stay() {
		battle.leave(id(battle, "Mage"));

		assertThat(battle.combatants()).extracting(Combatant::name).doesNotContain("Mage");
		assertThatExceptionOfType(InvalidInputException.class).isThrownBy(() -> battle.leave(id(battle, "Ana")));
	}

	private static Battle squadOf(int size) {
		var battle = begin(TurnOrder.SIDES);
		battle.leave(id(battle, "Left guard"));
		battle.leave(id(battle, "Mage"));
		var profile = new CombatProfile(List.of(DamageTrack.pool("stamina", "Stamina", 4, 4)), null, List.of(), 1, true);
		var kind = UUID.randomUUID();
		IntStream.rangeClosed(1, size).forEach(number -> battle.join(new Combatant(UUID.randomUUID(), "Reaver " + number, kind, null, null, 2 + number, 5,
				false, null, profile, List.of(), Map.of(), Map.of(), null, List.of(), Side.FOES)));
		return battle;
	}

	private static Battle beginOn(Room room) {
		var map = new BattleMap(10, 8, Ground.CONCRETE, List.of(), List.of(room), null);
		var story = Stage.storyOn(map, "Ana", "Bo");
		return begin(TurnOrder.INITIATIVE, story);
	}

	private static Battle begin(TurnOrder order) {
		return begin(order, Stage.story("Ana", "Bo"));
	}

	private static Battle begin(TurnOrder order, Story story) {
		var evening = Evening.begin(new GmId(UUID.randomUUID()), story.session().campaignId(), story.session().id());
		return new Muster(Stage.game(order), _ -> Stage.PROFILE, _ -> 1).begin(evening, story.scene(DOCK), story);
	}

	private static void scores(Battle battle, Integer ana, Integer bo, Integer guard, Integer mage) {
		battle.setInitiative(id(battle, "Ana"), ana);
		battle.setInitiative(id(battle, "Bo"), bo);
		battle.setInitiative(id(battle, "Left guard"), guard);
		battle.setInitiative(id(battle, "Mage"), mage);
	}

	private static List<String> turns(Battle battle, int count) {
		var turns = new ArrayList<String>();
		for (var i = 0; i < count; i++) {
			battle.nextTurn();
			var name = battle.combatants().stream().filter(c -> c.id().equals(battle.turnOf())).map(Combatant::name).findFirst().orElseThrow();
			turns.add(name + " " + battle.round());
		}
		return turns;
	}

	private static String nameOf(Battle battle, UUID id) {
		return battle.combatants().stream().filter(c -> c.id().equals(id)).map(Combatant::name).findFirst().orElse("nobody");
	}

	private static Combatant combatant(Battle battle, String name) {
		return battle.combatants().stream().filter(c -> c.name().equals(name)).findFirst().orElseThrow();
	}

	private static UUID id(Battle battle, String name) {
		return combatant(battle, name).id();
	}

	private static void refused(Runnable command) {
		assertThatExceptionOfType(InvalidInputException.class).isThrownBy(command::run);
	}

	private static Combatant find(Battle battle, String name) {
		return battle.combatants().stream().filter(combatant -> combatant.name().equals(name)).findFirst().orElseThrow();
	}

	@Test
	void an_ally_acts_with_the_side_of_the_players() {
		var sides = begin(TurnOrder.SIDES);
		sides.takeSide(id(sides, "Mage"), Side.PLAYERS);
		for (var name : List.of("Ana", "Left guard", "Bo")) {
			sides.giveTurnTo(id(sides, name));
		}

		assertThat(sides.nextSide()).isEqualTo(Side.PLAYERS);
	}

	@Test
	void players_see_who_is_their_ally() {
		battle.takeSide(id(battle, "Mage"), Side.PLAYERS);

		assertThat(battle.asPlayersSeeIt().tokens()).filteredOn(TableView.Token::ally).extracting(TableView.Token::name).containsExactly("Mage");
	}

	@Test
	void players_never_change_sides() {
		assertThatExceptionOfType(InvalidInputException.class).isThrownBy(() -> battle.takeSide(id(battle, "Ana"), Side.FOES));
		assertThatExceptionOfType(InvalidInputException.class).isThrownBy(() -> battle.takeSide(id(battle, "Mage"), null));
	}

	@Test
	void a_turncoat_no_longer_belongs_to_the_squad() {
		var squad = squadOf(3);
		squad.takeSide(id(squad, "Reaver 1"), Side.PLAYERS);

		squad.giveTurnTo(id(squad, "Reaver 2"));

		assertThat(squad.hadTheirTurn()).containsExactlyInAnyOrder(id(squad, "Reaver 2"), id(squad, "Reaver 3"));
	}

	@Test
	void an_area_is_seen_by_everybody_until_it_is_lifted() {
		battle.lay(fog(null, 3, 90));
		var fog = battle.areas().getFirst();
		battle.lay(fog(fog.id(), 5, -90));

		assertThat(battle.asPlayersSeeIt().areas()).containsExactly(new Area(fog.id(), "Fog", Area.Shape.CONE, 2.5, 3.5, 5, 1, 270));

		battle.lift(fog.id());
		assertThat(battle.areas()).isEmpty();
		assertThatExceptionOfType(NotFoundException.class).isThrownBy(() -> battle.lift(fog.id()));
	}

	@Test
	void an_area_has_a_size_and_touches_the_map() {
		assertThatExceptionOfType(InvalidInputException.class).isThrownBy(() -> battle.lay(fog(null, 0, 0)));
		assertThatExceptionOfType(InvalidInputException.class).isThrownBy(() -> battle.lay(new Area(null, "Fog", null, 1, 1, 2, 1, 0)));
		assertThatExceptionOfType(InvalidInputException.class).isThrownBy(() -> battle.lay(new Area(null, "Fog", Area.Shape.CIRCLE, 99, 1, 2, 1, 0)));
		assertThatExceptionOfType(NotFoundException.class).isThrownBy(() -> battle.lay(fog(UUID.randomUUID(), 3, 0)));
	}

	@Test
	void going_back_restores_everything_players_knew() {
		scores(battle, 20, 15, 10, 5);
		battle.nextTurn();
		var before = battle.state();
		var seen = battle.asPlayersSeeIt();

		battle.nextTurn();
		battle.move(id(battle, "Ana"), 5, 5);
		battle.damage(id(battle, "Mage"), "stun", 9);
		battle.changeThing(0, PieceState.BROKEN);
		battle.lay(fog(null, 3, 0));
		battle.returnTo(before);

		assertThat(battle.state()).isEqualTo(before);
		assertThat(battle.asPlayersSeeIt()).isEqualTo(seen);
	}

	private static Area fog(UUID id, int size, int angle) {
		return new Area(id, " Fog ", Area.Shape.CONE, 2.5, 3.5, size, 1, angle);
	}

	@Test
	void an_area_hurts_nobody_of_the_squad_outside() {
		var battle = squadOf(3);
		battle.hurtOnly("stamina", Map.of(id(battle, "Reaver 1"), 9), Harm.LIGHTER);

		assertThat(find(battle, "Reaver 2").condition()).isEqualTo(Condition.UNHURT);
		assertThat(find(battle, "Reaver 3").condition()).isEqualTo(Condition.UNHURT);
	}

	@Test
	void players_learn_of_an_area_in_the_dark_once_they_see_the_place() {
		var battle = beginOn(new Room("Vault", 6, 2, 4, 4, Ground.METAL, true, false));
		battle.lay(new Area(null, "Gas", Area.Shape.CIRCLE, 8, 4, 1, 1, 0));
		assertThat(battle.asPlayersSeeIt().areas()).isEmpty();

		battle.setUnexplored(0, false);

		assertThat(battle.asPlayersSeeIt().areas()).extracting(Area::name).containsExactly("Gas");
	}
}
