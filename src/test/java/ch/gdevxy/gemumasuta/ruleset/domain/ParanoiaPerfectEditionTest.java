package ch.gdevxy.gemumasuta.ruleset.domain;

import static org.assertj.core.api.Assertions.assertThat;

import ch.gdevxy.gemumasuta.ruleset.CombatProfile.DamageTrack;
import ch.gdevxy.gemumasuta.ruleset.CombatProfile.Derived;
import ch.gdevxy.gemumasuta.ruleset.adapter.out.resource.RealGames;
import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.Test;

class ParanoiaPerfectEditionTest {

	private final FightRules paranoia = RealGames.called("paranoia-perfect").fight();

	@Test
	void wounds_have_names_and_the_last_one_is_final() {
		var profile = paranoia.combatProfile(new Sheet(Map.of()));

		assertThat(profile.initiative()).isNull();
		assertThat(profile.tracks()).containsExactly(
				new DamageTrack("wounds", "Wounds", List.of("Hurt", "Injured", "Maimed", "Dead"), 4, 3));
	}

	@Test
	void shows_what_matters_in_a_fight() {
		var sheet = new Sheet(Map.of("clearance", "Orange", "violence", "3", "moxie", "5", "mutantPower", "Levitation"));

		assertThat(paranoia.combatProfile(sheet).numbers()).containsExactly(new Derived("Clearance", "Orange"),
				new Derived("Violence", "3"), new Derived("Moxie", "5"), new Derived("Mutant power", "Levitation"));
	}

	@Test
	void an_empty_sheet_is_an_infrared_citizen() {
		assertThat(paranoia.combatProfile(new Sheet(Map.of())).numbers())
				.containsExactly(new Derived("Clearance", "Infrared"), new Derived("Violence", "1"));
	}
}
