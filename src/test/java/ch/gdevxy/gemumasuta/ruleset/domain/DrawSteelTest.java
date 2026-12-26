package ch.gdevxy.gemumasuta.ruleset.domain;

import static org.assertj.core.api.Assertions.assertThat;

import ch.gdevxy.gemumasuta.ruleset.CombatProfile.DamageTrack;
import java.util.Map;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;

class DrawSteelTest {

	private final DrawSteel drawSteel = new DrawSteel();

	@Test
	void stamina_is_one_pool_and_half_of_it_gone_is_winded() {
		assertThat(track(Map.of("stamina", "45"))).isEqualTo(DamageTrack.pool("stamina", "Stamina", 45, 23));
	}

	@Test
	void minions_are_never_winded() {
		assertThat(track(Map.of("stamina", "5", "organization", "Minion")).badlyHurtAt()).isEqualTo(5);
	}

	@ParameterizedTest
	@CsvSource({"1, Platoon, Brute, 40", "1, Horde, Harrier, 15", "1, Minion, Artillery, 3", "2, Elite, Defender, 100", "3, Leader, , 120", "1, Solo, , 200"})
	void without_stamina_on_the_sheet_the_usual_one_is_used(String level, String organization, String role, int stamina) {
		assertThat(track(Map.of("level", level, "organization", organization, "role", role == null ? "" : role)).outAt()).isEqualTo(stamina);
	}

	@ParameterizedTest
	@CsvSource({"1S, 1", "1L, 1", "2, 2", "5, 5"})
	void size_says_how_many_squares_somebody_takes(String size, int space) {
		assertThat(drawSteel.combatProfile(new Sheet(Map.of("size", size))).space()).isEqualTo(space);
	}

	private DamageTrack track(Map<String, String> sheet) {
		return drawSteel.combatProfile(new Sheet(sheet)).tracks().getFirst();
	}
}
