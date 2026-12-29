package ch.gdevxy.gemumasuta.ruleset.domain;

import static org.assertj.core.api.Assertions.assertThat;

import ch.gdevxy.gemumasuta.ruleset.CombatProfile.DamageTrack;
import ch.gdevxy.gemumasuta.ruleset.CombatProfile.Derived;
import ch.gdevxy.gemumasuta.ruleset.CombatProfile.Grades;
import ch.gdevxy.gemumasuta.ruleset.CombatProfile.Initiative;
import ch.gdevxy.gemumasuta.ruleset.domain.Amount.Part;
import ch.gdevxy.gemumasuta.ruleset.domain.Boxes.Share;
import ch.gdevxy.gemumasuta.ruleset.domain.ShownNumber.Counted;
import ch.gdevxy.gemumasuta.ruleset.domain.ShownNumber.Unit;
import ch.gdevxy.gemumasuta.ruleset.domain.ShownNumber.Written;
import java.util.Collections;
import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;

class BlocksTest {

	private static final Amount TEA = new Amount(0, List.of(new Part("tea", 2, false)), null, null);

	@Test
	void an_amount_adds_fields_to_a_fixed_number() {
		var amount = new Amount(3, List.of(new Part("tea", 2, false), new Part("milk", 1, false)), null, null);

		assertThat(amount.of(sheet("tea", "5", "milk", "4"))).isEqualTo(12);
	}

	@ParameterizedTest
	@CsvSource({"4, 2", "5, 3", "0, 0", "-3, -1", "'', 1", "a lot, 1"})
	void half_a_field_is_rounded_up_also_where_it_is_empty(String tea, int half) {
		assertThat(new Amount(0, List.of(new Part("tea", 2, true)), null, null).of(sheet("tea", tea))).isEqualTo(half);
	}

	@Test
	void every_field_is_halved_on_its_own() {
		var amount = new Amount(0, List.of(new Part("tea", 0, true), new Part("milk", 0, true)), null, null);

		assertThat(amount.of(sheet("tea", "3", "milk", "3"))).isEqualTo(4);
	}

	@ParameterizedTest
	@CsvSource({"'', 5", "9, 9", "0, 1", "a lot, 5"})
	void a_field_may_overrule_the_sum_but_not_the_least_value(String cups, int amount) {
		assertThat(new Amount(3, List.of(new Part("tea", 2, false)), 1, "cups").of(sheet("cups", cups))).isEqualTo(amount);
	}

	@ParameterizedTest
	@CsvSource({"10, 6", "11, 7", "1, 1", "-4, 1"})
	void boxes_say_from_which_share_of_them_somebody_is_badly_hurt(String tea, int badlyHurtAt) {
		var track = new Boxes("cracks", "Cracks", TEA, new Share(3, 5)).of(sheet("tea", tea));

		assertThat(track.badlyHurtAt()).isEqualTo(badlyHurtAt);
		assertThat(track.levels()).hasSize(Math.max(1, Integer.parseInt(tea))).hasSize(track.outAt()).containsOnly("");
	}

	@ParameterizedTest
	@CsvSource({"3, 3", "0, 1", "-4, 1"})
	void graded_boxes_leave_somebody_badly_hurt_only_when_all_are_marked(String tea, int boxes) {
		var grades = new Grades("Dents", "Holes", true);

		assertThat(new GradedBoxes("cracks", "Cracks", TEA, grades, false).of(sheet("tea", tea)))
				.isEqualTo(new DamageTrack("cracks", "Cracks", Collections.nCopies(boxes, ""), boxes, boxes, grades, false));
	}

	@Test
	void every_other_track_has_one_kind_of_damage_and_decides() {
		var boxes = new Boxes("cracks", "Cracks", TEA, new Share(3, 5)).of(sheet());
		var steps = new NamedSteps("cracks", "Cracks", List.of("Chipped", "Broken"), "Chipped").of(sheet());

		assertThat(List.of(boxes, steps, DamageTrack.pool("cracks", "Cracks", 4, 2))).allSatisfy(track -> {
			assertThat(track.grades()).isNull();
			assertThat(track.decides()).isTrue();
		});
	}

	@Test
	void named_steps_are_the_same_for_everybody() {
		assertThat(new NamedSteps("cracks", "Cracks", List.of("Chipped", "Leaking", "Broken"), "Leaking").of(sheet("tea", "9")))
				.isEqualTo(new DamageTrack("cracks", "Cracks", List.of("Chipped", "Leaking", "Broken"), 3, 2));
	}

	@Test
	void initiative_has_an_amount_and_dice() {
		var dice = new Amount(1, List.of(), null, null);

		assertThat(new InitiativeRoll(TEA, dice, 8, true).of(sheet("tea", "7"))).isEqualTo(new Initiative(7, 1, 8, true));
	}

	@Test
	void a_number_is_shown_with_the_word_that_fits() {
		var cups = new Counted("Tea", TEA, new Unit("cup", "cups"));

		assertThat(cups.of(sheet("tea", "1"))).contains(new Derived("Tea", "1 cup"));
		assertThat(cups.of(sheet("tea", "0"))).contains(new Derived("Tea", "0 cups"));
		assertThat(new Counted("Tea", TEA, null).of(sheet())).contains(new Derived("Tea", "2"));
	}

	@Test
	void an_empty_text_is_left_out_or_has_a_usual_value() {
		assertThat(new Written("Biscuit", "biscuit", null).of(sheet("biscuit", " "))).isEmpty();
		assertThat(new Written("Biscuit", "biscuit", "Plain").of(sheet("biscuit", " "))).contains(new Derived("Biscuit", "Plain"));
		assertThat(new Written("Biscuit", "biscuit", "Plain").of(sheet("biscuit", "Ginger"))).contains(new Derived("Biscuit", "Ginger"));
	}

	@Test
	void a_game_without_an_initiative_score_has_none() {
		var profile = new FightBlocks(List.of(new Boxes("cracks", "Cracks", TEA, new Share(1, 2))), null, List.of(new Written("Biscuit", "biscuit", null)))
				.combatProfile(sheet());

		assertThat(profile.initiative()).isNull();
		assertThat(profile.numbers()).isEmpty();
		assertThat(profile.space()).isEqualTo(1);
		assertThat(profile.squad()).isFalse();
	}

	private static Sheet sheet() {
		return new Sheet(Map.of());
	}

	private static Sheet sheet(String key, String value) {
		return new Sheet(Map.of(key, value));
	}

	private static Sheet sheet(String key, String value, String other, String otherValue) {
		return new Sheet(Map.of(key, value, other, otherValue));
	}
}
