package ch.gdevxy.gemumasuta.ruleset.domain;

import static org.assertj.core.api.Assertions.assertThat;

import ch.gdevxy.gemumasuta.ruleset.CombatProfile;
import ch.gdevxy.gemumasuta.ruleset.CombatProfile.DamageTrack;
import ch.gdevxy.gemumasuta.ruleset.CombatProfile.Derived;
import ch.gdevxy.gemumasuta.ruleset.CombatProfile.Grades;
import ch.gdevxy.gemumasuta.ruleset.adapter.out.resource.RealGames;
import java.util.Collections;
import java.util.HashMap;
import java.util.Map;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;

class VampireFifthEditionTest {

	private final FightRules vampire = RealGames.called("vampire-5e").fight();

	@ParameterizedTest
	@CsvSource({"3, , 6", "0, , 3", " , , 5", "3, 9, 9", " , 1, 1"})
	void health_is_what_the_sheet_says_or_follows_from_stamina(String stamina, String health, int boxes) {
		assertThat(profile("stamina", stamina, "health", health).tracks().getFirst()).isEqualTo(track("health", "Health", boxes, true));
	}

	@ParameterizedTest
	@CsvSource({"4, 3, , 7", "4, , , 6", " , , , 4", "4, 3, 5, 5", "0, 0, , 1"})
	void willpower_is_what_the_sheet_says_or_follows_from_composure_and_resolve(String composure, String resolve, String willpower, int boxes) {
		assertThat(profile("composure", composure, "resolve", resolve, "willpower", willpower).tracks().getLast())
				.isEqualTo(track("willpower", "Willpower", boxes, false));
	}

	@Test
	void whose_turn_it_is_follows_from_what_people_do_and_not_from_a_score() {
		assertThat(profile().initiative()).isNull();
	}

	@Test
	void an_empty_sheet_is_a_mortal_and_nothing_else_is_made_up() {
		assertThat(profile().numbers()).containsExactly(new Derived("Kind", "Mortal"));
	}

	@Test
	void shows_what_a_storyteller_needs_at_a_glance() {
		assertThat(profile("kind", "Ghoul", "difficulty", "3", "physicalDice", "5", "socialDice", "3", "mentalDice", "4", "unusualDice", "Melee 7", "armor", "2",
				"bloodPotency", "0", "disciplines", "Hits hard", "clan", "The night shift").numbers())
				.containsExactly(new Derived("Kind", "Ghoul"), new Derived("Difficulty", "3"), new Derived("Physical dice", "5"), new Derived("Social dice", "3"),
						new Derived("Mental dice", "4"), new Derived("Unusually good at", "Melee 7"), new Derived("Armor", "2"),
						new Derived("Blood potency", "0"), new Derived("Disciplines", "Hits hard"));
	}

	private CombatProfile profile(String... keysAndValues) {
		var sheet = new HashMap<String, String>();
		for (int i = 0; i < keysAndValues.length; i += 2) {
			if (keysAndValues[i + 1] != null) {
				sheet.put(keysAndValues[i], keysAndValues[i + 1]);
			}
		}
		return vampire.combatProfile(new Sheet(Map.copyOf(sheet)));
	}

	private static DamageTrack track(String key, String label, int boxes, boolean decides) {
		return new DamageTrack(key, label, Collections.nCopies(boxes, ""), boxes, boxes, new Grades("Superficial", "Aggravated", true), decides);
	}
}
