package ch.gdevxy.gemumasuta.assistant.domain.prompt;

import static org.assertj.core.api.Assertions.assertThat;

import ch.gdevxy.gemumasuta.assistant.domain.prompt.Dossier.Weight;
import java.util.stream.Collectors;
import java.util.stream.Stream;
import org.junit.jupiter.api.Test;

class DossierTest {

	private static final int NOTICE = Dossier.LEFT_OUT.length();

	private final Dossier dossier = new Dossier().add(fifty("truth ")).add(Weight.WORDS_OF_THE_ABSENT, fifty("words "))
			.add(Weight.DETAIL_ELSEWHERE, fifty("gun ")).add(Weight.DETAIL_ELSEWHERE, fifty("long sheet ")).add(Weight.TEXT_ELSEWHERE, fifty("scene "))
			.add(Weight.PAST, fifty("old ")).add(Weight.PAST, fifty("new "))
			.add(Weight.PEOPLE_ELSEWHERE, fifty("Bo, who is tall "), fifty("Bo ")).add(fifty("log"));

	@Test
	void everything_stays_when_there_is_room() {
		assertThat(dossier.render(3_000)).isEqualTo(fifty("truth ", "words ", "gun ", "long sheet ", "scene ", "old ", "new ", "Bo, who is tall ", "log"));
	}

	@Test
	void the_least_relevant_long_text_goes_first_and_the_writer_is_told() {
		assertThat(dossier.render(NOTICE + 2_500)).isEqualTo(Dossier.LEFT_OUT + fifty("truth ", "words ", "gun ", "scene ", "old ", "new ", "Bo, who is tall ", "log"));
		assertThat(dossier.render(NOTICE + 1_700)).isEqualTo(Dossier.LEFT_OUT + fifty("truth ", "old ", "new ", "Bo, who is tall ", "log"));
	}

	@Test
	void then_the_oldest_past_goes_and_people_elsewhere_are_only_named() {
		assertThat(dossier.render(NOTICE + 1_500)).isEqualTo(Dossier.LEFT_OUT + fifty("truth ", "new ", "Bo, who is tall ", "log"));
		assertThat(dossier.render(NOTICE + 600)).isEqualTo(Dossier.LEFT_OUT + fifty("truth ", "Bo ", "log"));
	}

	@Test
	void what_is_essential_is_shortened_evenly_when_nothing_else_is_left() {
		Dossier large = new Dossier().add("a".repeat(500)).add("short ").add("b".repeat(300));

		String text = large.render(NOTICE + 206);

		assertThat(text).hasSizeLessThanOrEqualTo(NOTICE + 206).contains("a".repeat(90), "short ", "b".repeat(90));
	}

	private static String fifty(String... words) {
		return Stream.of(words).map(word -> word.repeat(50)).collect(Collectors.joining());
	}
}
