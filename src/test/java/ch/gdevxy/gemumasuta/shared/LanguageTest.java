package ch.gdevxy.gemumasuta.shared;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatExceptionOfType;

import java.util.stream.Stream;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.EnumSource;
import org.junit.jupiter.params.provider.ValueSource;
import tools.jackson.databind.json.JsonMapper;

class LanguageTest {

	private static final JsonMapper JSON = JsonMapper.shared();

	@Test
	void seven_languages_are_known_by_the_codes_of_the_contract() {
		assertThat(Stream.of(Language.values()).map(Language::code)).containsExactly("en", "fr", "de", "it", "es", "pt", "nl");
	}

	@ParameterizedTest
	@EnumSource
	void a_language_is_written_as_its_code_and_read_back(Language language) {
		assertThat(JSON.writeValueAsString(language)).isEqualTo("\"" + language.code() + "\"");
		assertThat(JSON.readValue("\"" + language.code() + "\"", Language.class)).isEqualTo(language);
	}

	@Test
	void nothing_stays_nothing() {
		assertThat(JSON.readValue("null", Language.class)).isNull();
	}

	@ParameterizedTest
	@ValueSource(strings = {"FR", "fr-CH", "French", "ja", ""})
	void an_unknown_code_is_refused_with_the_choices(String code) {
		assertThatExceptionOfType(InvalidInputException.class).isThrownBy(() -> Language.of(code))
				.withMessageStartingWith("There is no language \"" + code + "\" to play in").withMessageContaining("fr (Français)");
	}
}
