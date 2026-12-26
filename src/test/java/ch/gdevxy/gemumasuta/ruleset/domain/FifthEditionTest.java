package ch.gdevxy.gemumasuta.ruleset.domain;

import static org.assertj.core.api.Assertions.assertThat;

import ch.gdevxy.gemumasuta.ruleset.CombatProfile.DamageTrack;
import ch.gdevxy.gemumasuta.ruleset.CombatProfile.Derived;
import ch.gdevxy.gemumasuta.ruleset.CombatProfile.Initiative;
import java.util.Map;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;

class FifthEditionTest {

	private final FifthEdition fifth = new FifthEdition();

	@Test
	void hit_points_are_one_pool_and_half_of_them_gone_is_bloodied() {
		assertThat(fifth.combatProfile(new Sheet(Map.of("hitPoints", "45"))).tracks()).containsExactly(DamageTrack.pool("hitPoints", "Hit points", 45, 23));
	}

	@Test
	void initiative_is_a_d20_and_dexterity_unless_the_sheet_says_better() {
		assertThat(fifth.combatProfile(new Sheet(Map.of("dexterity", "15"))).initiative()).isEqualTo(new Initiative(2, 1, 20, true));
		assertThat(fifth.combatProfile(new Sheet(Map.of("dexterity", "7"))).initiative().base()).isEqualTo(-2);
		assertThat(fifth.combatProfile(new Sheet(Map.of("dexterity", "15", "initiative", "6"))).initiative().base()).isEqualTo(6);
	}

	@ParameterizedTest
	@CsvSource({"Tiny, 1", "Medium, 1", "Large, 2", "Huge, 3", "Gargantuan, 4"})
	void large_creatures_take_more_squares(String size, int space) {
		assertThat(fifth.combatProfile(new Sheet(Map.of("size", size))).space()).isEqualTo(space);
	}

	@Test
	void abilities_are_shown_as_what_is_added_to_a_roll() {
		assertThat(fifth.combatProfile(new Sheet(Map.of("strength", "18", "wisdom", "9"))).numbers())
				.contains(new Derived("Rolls and saves", "Str +4, Dex +0, Con +0, Int +0, Wis -1, Cha +0"));
	}
}
