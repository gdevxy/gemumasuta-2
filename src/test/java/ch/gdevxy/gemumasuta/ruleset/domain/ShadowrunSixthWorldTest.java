package ch.gdevxy.gemumasuta.ruleset.domain;

import static org.assertj.core.api.Assertions.assertThat;

import ch.gdevxy.gemumasuta.ruleset.CombatProfile.DamageTrack;
import ch.gdevxy.gemumasuta.ruleset.CombatProfile.Derived;
import ch.gdevxy.gemumasuta.ruleset.CombatProfile.Initiative;
import ch.gdevxy.gemumasuta.ruleset.adapter.out.resource.RealGames;
import java.util.Map;
import org.junit.jupiter.api.Test;

class ShadowrunSixthWorldTest {

	private final FightRules shadowrun = RealGames.called("shadowrun-6e").fight();

	@Test
	void damage_tracks_grow_with_half_the_attribute_rounded_up() {
		var tracks = shadowrun.combatProfile(new Sheet(Map.of("body", "5", "willpower", "2"))).tracks();

		assertThat(tracks).extracting(DamageTrack::key).containsExactly("physical", "stun");
		assertThat(tracks).extracting(DamageTrack::outAt).containsExactly(11, 9);
		assertThat(tracks).allSatisfy(track -> assertThat(track.levels()).hasSize(track.outAt()).containsOnly(""));
	}

	@Test
	void initiative_and_pools_follow_from_the_attributes() {
		var profile = shadowrun.combatProfile(
				new Sheet(Map.of("body", "4", "armor", "3", "reaction", "5", "intuition", "2")));

		assertThat(profile.initiative()).isEqualTo(new Initiative(7, 1, 6, false));
		assertThat(profile.numbers()).containsExactly(new Derived("Defense Rating", "7"),
				new Derived("Dodge", "7 dice"), new Derived("Resist damage", "4 dice"));
	}

	@Test
	void faster_people_roll_more_initiative_dice_and_nobody_rolls_none() {
		assertThat(initiativeWithDice("3")).isEqualTo(new Initiative(10, 3, 6, false));
		assertThat(initiativeWithDice("0")).isEqualTo(new Initiative(10, 1, 6, false));
	}

	private Initiative initiativeWithDice(String dice) {
		return shadowrun.combatProfile(new Sheet(Map.of("reaction", "6", "intuition", "4", "initiativeDice", dice))).initiative();
	}

	@Test
	void an_empty_or_unreadable_sheet_is_an_average_person_without_armor() {
		var average = shadowrun.combatProfile(new Sheet(null));

		assertThat(average.initiative()).isEqualTo(new Initiative(6, 1, 6, false));
		assertThat(average.numbers()).contains(new Derived("Defense Rating", "3"));
		assertThat(shadowrun.combatProfile(new Sheet(Map.of("body", "a lot", "reaction", "999999999")))).isEqualTo(average);
	}
}
