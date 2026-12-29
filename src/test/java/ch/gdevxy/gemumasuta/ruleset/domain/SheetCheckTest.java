package ch.gdevxy.gemumasuta.ruleset.domain;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatExceptionOfType;

import ch.gdevxy.gemumasuta.ruleset.adapter.out.resource.RealGames;
import ch.gdevxy.gemumasuta.shared.InvalidInputException;
import java.util.HashMap;
import java.util.Map;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;

class SheetCheckTest {

	private final SheetCheck shadowrun = new SheetCheck(RealGames.called("shadowrun-6e").system());
	private final SheetCheck paranoia = new SheetCheck(RealGames.called("paranoia-perfect").system());

	@Test
	void tidies_values_and_drops_blank_ones() {
		var sheet = new HashMap<>(Map.of("body", " 04 ", "metatype", "troll", "agility", "  "));
		sheet.put("logic", null);

		assertThat(shadowrun.check(new Sheet(sheet))).isEqualTo(Map.of("body", "4", "metatype", "Troll"));
	}

	@ParameterizedTest
	@CsvSource({"body,strong,Body", "body,-1,Body", "body,100,Body", "metatype,Goblin,Metatype", "sanity,5,sanity"})
	void names_the_field_that_is_wrong(String key, String value, String named) {
		assertThatExceptionOfType(InvalidInputException.class)
				.isThrownBy(() -> shadowrun.check(new Sheet(Map.of(key, value)))).withMessageContaining(named);
	}

	@Test
	void numbers_stay_within_what_the_field_allows() {
		var drawSteel = new SheetCheck(RealGames.called("draw-steel").system());

		assertThat(drawSteel.check(new Sheet(Map.of("might", "-2", "stamina", "240")))).isEqualTo(Map.of("might", "-2", "stamina", "240"));
		assertThatExceptionOfType(InvalidInputException.class).isThrownBy(() -> drawSteel.check(new Sheet(Map.of("might", "-6"))))
				.withMessage("Might must be a whole number from -5 to 5");
	}

	@Test
	void keeps_free_text_but_not_without_end() {
		assertThat(paranoia.check(new Sheet(Map.of("mutantPower", "Speech")))).containsEntry("mutantPower", "Speech");
		assertThatExceptionOfType(InvalidInputException.class)
				.isThrownBy(() -> paranoia.check(new Sheet(Map.of("mutantPower", "x".repeat(501)))))
				.withMessage("Mutant power is too long: 501 characters, and 500 is the most");
	}
}
