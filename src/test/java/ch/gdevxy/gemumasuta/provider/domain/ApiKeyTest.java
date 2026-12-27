package ch.gdevxy.gemumasuta.provider.domain;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import ch.gdevxy.gemumasuta.shared.InvalidInputException;
import java.util.stream.Stream;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.MethodSource;
import org.junit.jupiter.params.provider.ValueSource;

class ApiKeyTest {

	private static final String VALUE = "not-a-real-key-00004f2a";

	@ParameterizedTest
	@ValueSource(strings = {"  " + VALUE, VALUE + "\n", "\r\n\t" + VALUE + " \r\n"})
	void spaces_and_line_breaks_around_a_key_are_ignored(String text) {
		assertThat(ApiKey.typed(text).value()).isEqualTo(VALUE);
	}

	@ParameterizedTest
	@MethodSource
	void what_cannot_be_a_key_is_refused(String text) {
		assertThatThrownBy(() -> ApiKey.typed(text)).isInstanceOf(InvalidInputException.class)
				.hasMessage("This doesn't look like a key. Copy it again from where you made it.");
	}

	static Stream<String> what_cannot_be_a_key_is_refused() {
		return Stream.of(null, "", "short", "0123456789 123456789", "x".repeat(19), "x".repeat(301), "k\u00e9y-with-an-accent-0000");
	}

	@ParameterizedTest
	@ValueSource(ints = {20, 300})
	void the_shortest_and_the_longest_key_are_accepted(int length) {
		assertThat(ApiKey.typed("x".repeat(length)).value()).hasSize(length);
	}

	@Test
	void a_key_never_shows_itself() {
		var key = ApiKey.typed(VALUE);

		assertThat(key.toString()).isEqualTo("ApiKey[...4f2a]").doesNotContain(VALUE);
		assertThat(key.ending()).isEqualTo("4f2a");
	}
}
