package ch.gdevxy.gemumasuta.world.domain;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatExceptionOfType;

import ch.gdevxy.gemumasuta.shared.InvalidInputException;
import ch.gdevxy.gemumasuta.world.WorldView.Line;
import java.util.Collections;
import java.util.List;
import org.junit.jupiter.api.Test;

class ProfileTest {

	@Test
	void only_a_name_is_needed_to_begin_with() {
		var profile = named("  Marta ");

		assertThat(profile.name()).isEqualTo("Marta");
		assertThat(profile.wants()).isEmpty();
		assertThat(profile.ask()).isEmpty();
		assertThat(profile.sheet()).isEmpty();
	}

	@Test
	void a_person_without_a_name_is_refused() {
		assertThatExceptionOfType(InvalidInputException.class).isThrownBy(() -> named(" "))
				.withMessage("The name is still empty");
	}

	@Test
	void text_that_is_too_long_says_by_how_much() {
		assertThatExceptionOfType(InvalidInputException.class).isThrownBy(() -> wanting("x".repeat(5001)))
				.withMessage("What they want is too long: 5001 characters, and 5000 is the most");
	}

	@Test
	void there_is_an_end_to_what_one_person_can_answer() {
		var lines = Collections.nCopies(61, new Line("Weather", "It rains.", ""));

		assertThatExceptionOfType(InvalidInputException.class).isThrownBy(() -> answering(lines))
				.withMessage("Answers to questions: 60 is the most");
	}

	@Test
	void a_missing_line_is_refused() {
		assertThatExceptionOfType(InvalidInputException.class).isThrownBy(() -> answering(Collections.singletonList(null)));
	}

	private static Profile named(String name) {
		return profile(name, null, null);
	}

	private static Profile wanting(String wants) {
		return profile("Marta", wants, null);
	}

	private static Profile answering(List<Line> ask) {
		return profile("Marta", null, ask);
	}

	private static Profile profile(String name, String wants, List<Line> ask) {
		return Profile.written(name, null, false, wants, null, null, null, null, ask, null, null, null, null, null, null);
	}
}
