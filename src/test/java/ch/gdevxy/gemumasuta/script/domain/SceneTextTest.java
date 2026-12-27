package ch.gdevxy.gemumasuta.script.domain;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatExceptionOfType;

import ch.gdevxy.gemumasuta.script.Detail;
import ch.gdevxy.gemumasuta.script.Mood;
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
		var scene = SceneText.written(" The booth ", null, Mood.INTERIOR, null, null, null, null, null, null, null);

		assertThat(scene.name()).isEqualTo("The booth");
		assertThat(scene.place()).isEmpty();
		assertThat(scene.readAloud()).isEmpty();
		assertThat(scene.notes()).isEmpty();
	}

	@Test
	void a_scene_can_wait_for_its_name() {
		assertThat(SceneText.written(" ", "", Mood.STREET, null, null, null, null, null, null, null).name()).isEmpty();
	}

	@Test
	void a_scene_needs_a_mood() {
		refused(() -> SceneText.written("The booth", "", null, null, null, null, null, null, null, null));
	}

	@Test
	void text_and_lists_have_limits() {
		refused(() -> paragraphs(List.of("x".repeat(10_001))));
		refused(() -> paragraphs(Collections.nCopies(101, "x")));
		assertThat(paragraphs(Collections.nCopies(100, "x".repeat(10_000))).readAloud()).hasSize(100);
	}

	@Test
	void notes_have_limits_and_stay_apart_from_what_players_notice() {
		var note = new Detail("The lock", "Hard. Failing wakes the dog.");

		assertThat(withNotes(List.of(note)).notes()).containsExactly(note);
		assertThat(withNotes(List.of(note)).lookCloser()).isEmpty();
		refused(() -> withNotes(Collections.nCopies(61, note)));
		refused(() -> withNotes(List.of(new Detail("The lock", "x".repeat(10_001)))));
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
	void people_the_campaign_does_not_have_are_left_out() {
		var cast = new Cast(Set.of(ANN), Set.of());

		assertThat(cast.onlyKnown(withPeople(ANN, UUID.randomUUID())).people()).containsExactly(ANN);
	}

	private static void refused(Runnable writing) {
		assertThatExceptionOfType(InvalidInputException.class).isThrownBy(writing::run);
	}

	private static SceneText paragraphs(List<String> readAloud) {
		return SceneText.written("The booth", "", Mood.INTERIOR, readAloud, null, null, null, null, null, null);
	}

	private static SceneText withNotes(List<Detail> notes) {
		return SceneText.written("The booth", "", Mood.INTERIOR, null, null, notes, null, null, null, null);
	}

	private static SceneText withPeople(UUID... people) {
		return SceneText.written("The booth", "", Mood.INTERIOR, null, null, null, List.of(people), null, null, null);
	}
}
