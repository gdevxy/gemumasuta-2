package ch.gdevxy.gemumasuta.script;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;

class MoodTest {

	@Test
	void a_place_is_explained_only_where_its_name_could_mislead() {
		assertThat(Mood.STREET.explained()).isEqualTo("STREET");
		assertThat(Mood.SALON.explained()).isEqualTo("SALON (a gallery after closing, with tall windows)");
	}
}
