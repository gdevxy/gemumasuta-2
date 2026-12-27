package ch.gdevxy.gemumasuta.bookshelf.domain.layout;

import static org.assertj.core.api.Assertions.assertThat;

import ch.gdevxy.gemumasuta.ruleset.domain.DrawSteel;
import ch.gdevxy.gemumasuta.ruleset.domain.FifthEdition;
import ch.gdevxy.gemumasuta.ruleset.domain.ParanoiaPerfectEdition;
import ch.gdevxy.gemumasuta.ruleset.domain.ShadowrunSixthWorld;
import java.util.List;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;

/** With the signs of the real games, and creatures nobody ever met. */
class CreatureHintTest {

	private final CreatureHint hint = new CreatureHint(List.of(new FifthEdition().creatureSigns(), new DrawSteel().creatureSigns(),
			new ShadowrunSixthWorld().creatureSigns(), new ParanoiaPerfectEdition().creatureSigns()));

	@ParameterizedTest
	@ValueSource(strings = {
			"Tiny Construct (Kettle), Unaligned\nAC 12\nHP 7 (2d4 + 2)\nSpeed 5 ft.\nCR 1/8 (XP 25; PB +2)\nIt whistles.",
			"Winziges Konstrukt (Kessel), gesinnungslos\nRüstungsklasse 12\nTrefferpunkte 7 (2W4 + 2)\nBewegungsrate 1,5 m\nHerausforderungsgrad 1/8 (25 EP)",
			"Level 2 Minion Harrier\nEV 3\nStamina 5\nSpeed 6\nStability 0\nFree Strike 1\nMight +0 Agility +2",
			"B A R S W L I C\n1 2 3 1 4 2 5 2\nDefense Rating 3\nCondition Monitor 9\nSkills: Brewing 4, Whistling 6",
			"Security Clearance: Orange\nViolence +1\nBrains -2\nChutzpah 3\nMechanics 0\nMoxie 6"})
	void a_creature_is_recognised_by_what_its_game_writes_down(String creature) {
		assertThat(hint.matches(creature, creature)).isTrue();
	}

	@ParameterizedTest
	@ValueSource(strings = {
			"The large kettle has a speed of its own, and whoever has AC 12 is wet.",
			"When you make an attack roll against AC 15, you deal 7 (2d6) damage. Your speed is 30 ft. until the tea is ready.",
			"Tea is served at level 3 of the building. Security clearance: orange."})
	void rules_that_mention_the_same_words_are_none(String rules) {
		assertThat(hint.matches(rules, rules)).isFalse();
	}

	@Test
	void a_chapter_with_a_creature_far_below_is_none() {
		assertThat(hint.matches("All about kettles.", "All about kettles.\nTiny Construct (Kettle), Unaligned\nAC 12\nHP 7 (2d4 + 2)\nSpeed 5 ft.")).isFalse();
	}
}
