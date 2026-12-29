package ch.gdevxy.gemumasuta.bookshelf.domain.layout;

import static org.assertj.core.api.Assertions.assertThat;

import ch.gdevxy.gemumasuta.ruleset.adapter.out.resource.RealGames;
import ch.gdevxy.gemumasuta.ruleset.domain.Game;
import java.util.List;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;

/** With the signs of the real games, and creatures nobody ever met. */
class CreatureHintTest {

	private final CreatureHint hint = new CreatureHint(RealGames.all().stream().map(Game::creatureSigns).toList());

	@ParameterizedTest
	@ValueSource(strings = {
			"Tiny Construct (Kettle), Unaligned\nAC 12\nHP 7 (2d4 + 2)\nSpeed 5 ft.\nCR 1/8 (XP 25; PB +2)\nIt whistles.",
			"Winziges Konstrukt (Kessel), gesinnungslos\nRüstungsklasse 12\nTrefferpunkte 7 (2W4 + 2)\nBewegungsrate 1,5 m\nHerausforderungsgrad 1/8 (25 EP)",
			"Level 2 Minion Harrier\nEV 3\nStamina 5\nSpeed 6\nStability 0\nFree Strike 1\nMight +0 Agility +2",
			"B A R S W L I C\n1 2 3 1 4 2 5 2\nDefense Rating 3\nCondition Monitor 9\nSkills: Brewing 4, Whistling 6",
			"Security Clearance: Orange\nViolence +1\nBrains -2\nChutzpah 3\nMechanics 0\nMoxie 6",
			"It only ever whistles at night.\nStandard Dice Pools: Physi-\ncal 2, Social 5, Mental 1\nSecondary Attributes:\nHealth 4, Willpower 3\nExceptional Dice Pools: Whistling 7",
			"Attributes: Strength 1, Stamina 2; Resolve 3\nSecondary Attributes: Health 5,\nWillpower 6\nSkills: Brewing 4\nBlood Potency: 1"})
	void a_creature_is_recognised_by_what_its_game_writes_down(String creature) {
		assertThat(hint.matches(creature, creature)).isTrue();
	}

	@ParameterizedTest
	@ValueSource(strings = {
			"The large kettle has a speed of its own, and whoever has AC 12 is wet.",
			"When you make an attack roll against AC 15, you deal 7 (2d6) damage. Your speed is 30 ft. until the tea is ready.",
			"Tea is served at level 3 of the building. Security clearance: orange.",
			"Whoever drinks it gets back Health 1 and Willpower 1. See the chapter on dice pools."})
	void rules_that_mention_the_same_words_are_none(String rules) {
		assertThat(hint.matches(rules, rules)).isFalse();
	}

	@Test
	void each_creature_is_recognised_by_its_own_game_only() {
		var kettle = "Standard Dice Pools: Physical 2\nSecondary Attributes: Health 4, Willpower 3\nExceptional Dice Pools: Whistling 7";

		assertThat(RealGames.all()).filteredOn(game -> new CreatureHint(List.of(game.creatureSigns())).matches(kettle, kettle))
				.extracting(game -> game.system().key().value()).containsExactly("vampire-5e");
	}

	@Test
	void a_chapter_with_a_creature_far_below_is_none() {
		assertThat(hint.matches("All about kettles.", "All about kettles.\nTiny Construct (Kettle), Unaligned\nAC 12\nHP 7 (2d4 + 2)\nSpeed 5 ft.")).isFalse();
	}
}
