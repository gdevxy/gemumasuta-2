package ch.gdevxy.gemumasuta.shared;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatExceptionOfType;

import java.util.Arrays;
import java.util.List;
import org.assertj.core.api.ThrowableAssert.ThrowingCallable;
import org.junit.jupiter.api.Test;

class InputsTest {

	@Test
	void length_is_measured_after_trimming() {
		assertThat(Inputs.text("The title", "  \0soap \n", 4)).isEqualTo("soap");
		assertRefused(() -> Inputs.text("The title", "soaps", 4), "The title is too long: 5 characters, and 4 is the most");
	}

	@Test
	void only_required_text_must_be_there() {
		assertThat(Inputs.text("The title", null, 4)).isEmpty();
		assertRefused(() -> Inputs.requiredText("The title", null, 4), "The title is still empty");
		assertRefused(() -> Inputs.requiredText("The title", " ", 4), "The title is still empty");
	}

	@Test
	void a_list_has_an_end_and_no_missing_entries() {
		assertThat(Inputs.list("Players", null, 2)).isEmpty();
		assertThat(Inputs.list("Players", List.of("Ana", "Bo"), 2)).containsExactly("Ana", "Bo");
		assertRefused(() -> Inputs.list("Players", List.of("Ana", "Bo", "Cy"), 2), "Players: 2 is the most");
		assertRefused(() -> Inputs.list("Players", Arrays.asList("Ana", null), 2), "Players: one of the entries is empty");
	}

	private static void assertRefused(ThrowingCallable attempt, String message) {
		assertThatExceptionOfType(InvalidInputException.class).isThrownBy(attempt).withMessage(message);
	}
}
