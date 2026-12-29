package ch.gdevxy.gemumasuta.play.domain;

import static ch.gdevxy.gemumasuta.play.domain.Stage.DOCK;
import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatExceptionOfType;

import ch.gdevxy.gemumasuta.ruleset.CombatProfile;
import ch.gdevxy.gemumasuta.ruleset.CombatProfile.DamageTrack;
import ch.gdevxy.gemumasuta.ruleset.CombatProfile.Grades;
import ch.gdevxy.gemumasuta.ruleset.GameSystem.TurnOrder;
import ch.gdevxy.gemumasuta.shared.GmId;
import ch.gdevxy.gemumasuta.shared.InvalidInputException;
import java.util.Collections;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.stream.IntStream;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.junit.jupiter.params.provider.EnumSource;
import tools.jackson.databind.json.JsonMapper;

/** Skin has five boxes and decides who is out. Nerve has three and does not. */
class GradedDamageTest {

	private final Battle battle = begin(Stage.TWO_KINDS);

	@ParameterizedTest
	@CsvSource({"1, 1", "2, 1", "5, 3", "6, 3"})
	void the_lighter_kind_is_halved_and_rounded_up(int amount, int boxes) {
		hurt("skin", amount, Harm.LIGHTER);

		assertSkin(boxes, 0);
	}

	@Test
	void the_lighter_kind_counts_in_full_where_the_game_says_so() {
		var skin = new DamageTrack("skin", "Skin", Collections.nCopies(5, ""), 5, 5, new Grades("Bruises", "Wounds", false), true);
		var battle = begin(new CombatProfile(List.of(skin), null, List.of(), 1, false));
		battle.hurt("skin", Map.of(guard(battle).id(), 3), Harm.LIGHTER);

		assertThat(guard(battle).damage()).containsEntry("skin", 3);
	}

	@Test
	void the_graver_kind_and_what_somebody_spends_are_never_halved() {
		hurt("skin", 2, Harm.GRAVER);
		assertSkin(2, 2);

		hurt("skin", 2, Harm.SPENT);
		assertSkin(4, 2);
	}

	@Test
	void a_graver_blow_marks_empty_boxes_before_it_turns_any() {
		hurt("skin", 6, Harm.LIGHTER);

		hurt("skin", 2, Harm.GRAVER);
		assertSkin(5, 2);

		hurt("skin", 1, Harm.GRAVER);
		assertSkin(5, 3);
	}

	@ParameterizedTest
	@EnumSource(Harm.class)
	void every_point_on_a_full_track_turns_a_box(Harm harm) {
		hurt("skin", 5, Harm.SPENT);

		hurt("skin", harm == Harm.LIGHTER ? 4 : 2, harm);

		assertSkin(5, 2);
	}

	@Test
	void one_blow_can_fill_the_track_and_turn_what_is_left() {
		hurt("skin", 8, Harm.LIGHTER);
		assertSkin(4, 0);

		hurt("skin", 6, Harm.LIGHTER);
		assertSkin(5, 2);
	}

	@ParameterizedTest
	@EnumSource(Harm.class)
	void what_is_left_after_everything_turned_is_lost(Harm harm) {
		hurt("skin", Integer.MAX_VALUE, harm);

		assertSkin(5, 5);
		assertThat(guard().out()).isTrue();
	}

	@Test
	void healing_empties_boxes_of_its_own_kind_and_is_never_halved() {
		hurt("skin", 2, Harm.GRAVER);
		hurt("skin", 3, Harm.SPENT);

		hurt("skin", -2, Harm.LIGHTER);
		assertSkin(3, 2);
		hurt("skin", -1, Harm.GRAVER);
		assertSkin(2, 1);
		hurt("skin", Integer.MIN_VALUE, Harm.LIGHTER);
		assertSkin(1, 1);
		hurt("skin", Integer.MIN_VALUE, Harm.GRAVER);
		assertSkin(0, 0);
	}

	@Test
	void somebody_is_badly_hurt_with_all_boxes_marked_and_out_with_all_of_them_grave() {
		hurt("skin", 4, Harm.GRAVER);
		assertThat(guard().condition()).isEqualTo(Condition.HURT);

		hurt("skin", 1, Harm.LIGHTER);
		assertThat(guard().condition()).isEqualTo(Condition.BADLY_HURT);

		hurt("skin", 1, Harm.LIGHTER);
		assertThat(guard().condition()).isEqualTo(Condition.OUT);

		hurt("skin", -1, Harm.GRAVER);
		assertThat(guard().condition()).isEqualTo(Condition.HURT);
	}

	@Test
	void a_track_that_does_not_decide_neither_hurts_nor_puts_out_and_tells_the_players_nothing() {
		var seen = battle.asPlayersSeeIt();

		hurt("nerve", 99, Harm.GRAVER);

		assertThat(guard().grave()).containsEntry("nerve", 3);
		assertThat(guard().condition()).isEqualTo(Condition.UNHURT);
		assertThat(guard().out()).isFalse();
		assertThat(battle.asPlayersSeeIt()).isEqualTo(seen);
	}

	@Test
	void players_see_no_boxes_and_no_kinds() {
		hurt("skin", 5, Harm.SPENT);

		assertThat(JsonMapper.builder().build().writeValueAsString(battle.asPlayersSeeIt())).contains("BADLY_HURT")
				.doesNotContain("damage", "grave", "skin", "nerve", "Bruises", "Wounds");
	}

	@Test
	void the_game_master_can_decide_against_the_boxes_until_they_decide_again() {
		battle.setOut(guard().id(), true);
		hurt("skin", 2, Harm.GRAVER);
		assertThat(guard().out()).isTrue();

		hurt("skin", 3, Harm.GRAVER);
		battle.setOut(guard().id(), false);
		assertThat(guard().condition()).isEqualTo(Condition.BADLY_HURT);

		hurt("skin", -1, Harm.GRAVER);
		hurt("skin", 2, Harm.GRAVER);
		assertThat(guard().out()).isTrue();
	}

	@Test
	void several_people_are_hurt_at_once_each_from_where_they_stand() {
		hurt("skin", 4, Harm.SPENT);
		var mage = find(battle, "Mage").id();

		battle.hurtOnly("skin", Map.of(guard().id(), 5, mage, 5), Harm.LIGHTER);

		assertSkin(5, 2);
		assertThat(find(battle, "Mage").damage()).containsEntry("skin", 3);
		assertThat(find(battle, "Mage").grave()).containsEntry("skin", 0);
	}

	@Test
	void going_back_brings_back_both_kinds() {
		hurt("skin", 3, Harm.GRAVER);
		var before = battle.state();
		hurt("skin", 9, Harm.LIGHTER);

		battle.takeBack(before);

		assertSkin(3, 3);
	}

	@Test
	void one_kind_of_damage_cannot_be_called_graver_or_spent() {
		var ordinary = begin(Stage.PROFILE);
		var blow = Map.of(guard(ordinary).id(), 1);

		refused(() -> ordinary.hurt("physical", blow, Harm.GRAVER), "Physical has only one kind of damage.");
		refused(() -> ordinary.hurt("physical", blow, Harm.SPENT), "Nobody can spend Physical.");
		assertThat(guard(ordinary).condition()).isEqualTo(Condition.UNHURT);
	}

	@Test
	void two_kinds_of_damage_cannot_be_given_as_one_level() {
		refused(() -> battle.damage(guard().id(), "skin", 2), "Skin has two kinds of damage. Say whether it is Bruises or Wounds.");
	}

	@Test
	void nobody_spends_less_than_nothing() {
		refused(() -> hurt("nerve", -1, Harm.SPENT), "Nobody can spend less than nothing.");
	}

	@Test
	void what_somebody_spends_is_never_of_the_graver_kind() {
		refused(() -> Harm.of(true, true), "What somebody spends is always the lighter kind of damage.");
		assertThat(Harm.of(false, false)).isEqualTo(Harm.LIGHTER);
	}

	@Test
	void in_a_squad_what_is_left_goes_on_and_is_not_halved_again() {
		var battle = squadOf(3, true);

		battle.hurt("skin", Map.of(find(battle, "Imp 1").id(), 11), Harm.LIGHTER);

		assertThat(find(battle, "Imp 1").out()).isTrue();
		assertThat(find(battle, "Imp 2").damage()).containsEntry("skin", 2);
		assertThat(find(battle, "Imp 2").grave()).containsEntry("skin", 0);
		assertThat(find(battle, "Imp 3").condition()).isEqualTo(Condition.UNHURT);
	}

	@Test
	void in_a_squad_a_grave_blow_stays_grave() {
		var battle = squadOf(3, true);

		battle.hurt("skin", Map.of(find(battle, "Imp 1").id(), 5), Harm.GRAVER);

		assertThat(find(battle, "Imp 1").out()).isTrue();
		assertThat(find(battle, "Imp 2").out()).isTrue();
		assertThat(find(battle, "Imp 3").grave()).containsEntry("skin", 1);
	}

	@Test
	void nothing_goes_on_that_puts_nobody_out_or_was_spent() {
		var undecided = squadOf(2, false);
		undecided.hurt("skin", Map.of(find(undecided, "Imp 1").id(), 9), Harm.GRAVER);
		assertThat(find(undecided, "Imp 2").damage()).isEmpty();

		var spending = squadOf(2, true);
		spending.hurt("skin", Map.of(find(spending, "Imp 1").id(), 9), Harm.SPENT);
		assertThat(find(spending, "Imp 2").condition()).isEqualTo(Condition.UNHURT);
	}

	@Test
	void without_a_squad_nothing_goes_on() {
		hurt("skin", 99, Harm.GRAVER);

		assertThat(find(battle, "Mage").condition()).isEqualTo(Condition.UNHURT);
	}

	private static Battle squadOf(int size, boolean decides) {
		var battle = begin(Stage.TWO_KINDS);
		var grades = new Grades("Bruises", "Wounds", true);
		var profile = new CombatProfile(List.of(new DamageTrack("skin", "Skin", List.of("", ""), 2, 2, grades, decides)), null, List.of(), 1, true);
		var kind = UUID.randomUUID();
		IntStream.rangeClosed(1, size).forEach(number -> battle.join(new Combatant(UUID.randomUUID(), "Imp " + number, kind, null, null, 2 + number, 5,
				false, null, profile, List.of(), Map.of(), Map.of(), null, List.of(), Side.FOES)));
		return battle;
	}

	private static Battle begin(CombatProfile profile) {
		var story = Stage.story("Ana");
		var evening = Evening.begin(new GmId(UUID.randomUUID()), story.session().campaignId(), story.session().id());
		return new Muster(Stage.game(TurnOrder.CALLED), _ -> profile, _ -> 1).begin(evening, story.scene(DOCK), story);
	}

	private void hurt(String track, int amount, Harm harm) {
		battle.hurt(track, Map.of(guard().id(), amount), harm);
	}

	private void assertSkin(int marked, int grave) {
		assertThat(guard().damage()).containsEntry("skin", marked);
		assertThat(guard().grave()).containsEntry("skin", grave);
	}

	private Combatant guard() {
		return guard(battle);
	}

	private static Combatant guard(Battle battle) {
		return find(battle, "Left guard");
	}

	private static Combatant find(Battle battle, String name) {
		return battle.combatants().stream().filter(combatant -> combatant.name().equals(name)).findFirst().orElseThrow();
	}

	private static void refused(Runnable command, String message) {
		assertThatExceptionOfType(InvalidInputException.class).isThrownBy(command::run).withMessage(message);
	}
}
