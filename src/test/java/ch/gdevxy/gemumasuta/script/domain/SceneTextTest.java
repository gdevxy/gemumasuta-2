package ch.gdevxy.gemumasuta.script.domain;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatExceptionOfType;

import ch.gdevxy.gemumasuta.script.SessionView.Mood;
import ch.gdevxy.gemumasuta.shared.InvalidInputException;
import java.util.Collections;
import java.util.List;
import java.util.Set;
import java.util.UUID;
import org.junit.jupiter.api.Test;

class SceneTextTest {

	private static final UUID ANN = UUID.randomUUID();

	@Test
	void parts_left_out_are_empty() {
		var scene = new SceneText(" The booth ", null, Mood.INTERIOR, null, null, null, null, null, null);

		assertThat(scene.name()).isEqualTo("The booth");
		assertThat(scene.place()).isEmpty();
		assertThat(scene.readAloud()).isEmpty();
	}

	@Test
	void a_scene_needs_a_name_and_a_mood() {
		refused(() -> new SceneText(" ", "", Mood.STREET, null, null, null, null, null, null));
		refused(() -> new SceneText("The booth", "", null, null, null, null, null, null, null));
	}

	@Test
	void text_and_lists_have_limits() {
		refused(() -> paragraphs(List.of("x".repeat(10_001))));
		refused(() -> paragraphs(Collections.nCopies(101, "x")));
		assertThat(paragraphs(Collections.nCopies(100, "x".repeat(10_000))).readAloud()).hasSize(100);
	}

	@Test
	void characters_the_database_cannot_store_are_dropped() {
		assertThat(paragraphs(List.of("a\0b")).readAloud()).containsExactly("ab");
	}

	@Test
	void somebody_is_listed_once() {
		assertThat(withPeople(ANN, ANN).people()).containsExactly(ANN);
	}

	@Test
	void only_people_of_the_campaign_can_be_added() {
		var cast = new Cast(Set.of(ANN), Set.of());

		assertThat(cast.check(withPeople(ANN)).people()).containsExactly(ANN);
		refused(() -> cast.check(withPeople(ANN, UUID.randomUUID())));
	}

	private static void refused(Runnable writing) {
		assertThatExceptionOfType(InvalidInputException.class).isThrownBy(writing::run);
	}

	private static SceneText paragraphs(List<String> readAloud) {
		return new SceneText("The booth", "", Mood.INTERIOR, readAloud, null, null, null, null, null);
	}

	private static SceneText withPeople(UUID... people) {
		return new SceneText("The booth", "", Mood.INTERIOR, null, null, List.of(people), null, null, null);
	}
}
