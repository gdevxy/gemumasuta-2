package ch.gdevxy.gemumasuta.assistant.domain.prompt;

import static org.assertj.core.api.Assertions.assertThat;

import ch.gdevxy.gemumasuta.assistant.domain.prompt.Dossier.Weight;
import org.junit.jupiter.api.Test;

class DossierTest {

	private final Dossier dossier = new Dossier().add("truth ").add(Weight.WORDS_OF_THE_ABSENT, "words ")
			.add(Weight.DETAIL_ELSEWHERE, "gun ").add(Weight.DETAIL_ELSEWHERE, "long sheet ").add(Weight.TEXT_ELSEWHERE, "scene ").add("log");

	@Test
	void everything_stays_when_there_is_room() {
		assertThat(dossier.render(1000)).isEqualTo("truth words gun long sheet scene log");
	}

	@Test
	void the_least_relevant_long_text_goes_first_and_the_writer_is_told() {
		assertThat(dossier.render(30)).startsWith("(Some long texts").endsWith("truth words gun scene log");
		assertThat(dossier.render(20)).endsWith("truth words log");
	}

	@Test
	void what_is_essential_stays_even_without_room() {
		assertThat(dossier.render(0)).endsWith(")\ntruth log");
	}
}
