package ch.gdevxy.gemumasuta.suggestion.domain;

import static ch.gdevxy.gemumasuta.suggestion.Samples.COLD_HARBOUR;
import static ch.gdevxy.gemumasuta.suggestion.Samples.LONG_NIGHT;
import static ch.gdevxy.gemumasuta.suggestion.Samples.fight;
import static ch.gdevxy.gemumasuta.suggestion.Samples.onlyPerson;
import static ch.gdevxy.gemumasuta.suggestion.Samples.person;
import static ch.gdevxy.gemumasuta.suggestion.Samples.scene;
import static ch.gdevxy.gemumasuta.suggestion.Samples.scenes;
import static ch.gdevxy.gemumasuta.suggestion.Samples.secret;
import static ch.gdevxy.gemumasuta.suggestion.Samples.wholeStory;
import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatExceptionOfType;

import ch.gdevxy.gemumasuta.ruleset.GameKeys;
import ch.gdevxy.gemumasuta.script.BattleMap;
import ch.gdevxy.gemumasuta.script.Foe;
import ch.gdevxy.gemumasuta.script.Ground;
import ch.gdevxy.gemumasuta.shared.GmId;
import ch.gdevxy.gemumasuta.shared.InvalidInputException;
import ch.gdevxy.gemumasuta.world.Worlds.NewPerson;
import java.time.Instant;
import java.util.Collections;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import org.assertj.core.api.ThrowableAssertAlternative;
import org.junit.jupiter.api.Test;

class ContentsTest {

	private static final UUID ANN = UUID.randomUUID();
	private static final UUID DEBT = UUID.randomUUID();
	private static final Known STORY = new Known(Set.of(ANN), Set.of(DEBT));

	@Test
	void a_scene_may_refer_to_somebody_the_suggestion_brings() {
		var contents = arrived(Kind.STORY, wholeStory()).contents();

		var mira = contents.people().getFirst().id();
		var jonas = contents.people().getLast().id();
		assertThat(List.of(mira, jonas)).doesNotContainNull().doesNotHaveDuplicates();
		assertThat(contents.scenes().getFirst().people()).containsExactly(mira);
		assertThat(contents.scenes().getFirst().secrets()).containsExactly(contents.secrets().getFirst().id());
		assertThat(contents.scenes().getLast().fight().foes()).extracting(Foe::personId).containsExactly(jonas);
	}

	@Test
	void a_scene_may_refer_to_somebody_in_the_story() {
		var contents = arrived(Kind.SCENE, scenes(scene("The pier", List.of(ANN.toString()), List.of(DEBT.toString())))).contents();

		assertThat(contents.scenes().getFirst().people()).containsExactly(ANN);
		assertThat(contents.scenes().getFirst().secrets()).containsExactly(DEBT);
	}

	@Test
	void what_is_added_later_may_refer_to_what_came_before() {
		var story = arrived(Kind.STORY, wholeStory());

		var grown = story.add(scenes(scene("The bridge", List.of("Mira"), List.of())), Known.NOTHING);

		assertThat(grown.contents().scenes()).hasSize(3);
		assertThat(grown.contents().scenes().getLast().people()).containsExactly(story.names().get("Mira"));
		assertThat(grown.version()).isEqualTo(story.version() + 1);
		var byId = story.add(scenes(scene("The bridge", List.of(story.names().get("Mira").toString()), List.of())), Known.NOTHING);
		assertThat(byId.contents()).isEqualTo(grown.contents());
	}

	@Test
	void an_unknown_name_is_refused_by_name() {
		var parcel = new Parcel(null, List.of(person("Jonas")), List.of(), null, List.of(scene("The pier", List.of("Mira"), List.of())));

		refused(Kind.SCENE, parcel).withMessageContainingAll("\"Mira\"", "\"Jonas\"");
		refused(Kind.SCENE, scenes(scene("The pier", List.of(UUID.randomUUID().toString()), List.of()))).withMessageContaining("nobody");
		refused(Kind.SCENE, scenes(scene("The pier", List.of(), List.of("the ship")))).withMessageContaining("\"the ship\"");
		refused(Kind.SCENE, scenes(scene("The pier", Collections.singletonList(null), List.of())));
	}

	@Test
	void a_secret_is_not_a_person() {
		var parcel = new Parcel(null, List.of(), List.of(secret("Mira", "She is gone.")), null,
				List.of(scene("The pier", List.of("Mira"), List.of())));

		refused(Kind.SCENE, parcel).withMessageContaining("\"Mira\"");
	}

	@Test
	void two_people_with_the_same_name_are_refused() {
		refused(Kind.SESSION, new Parcel(null, List.of(person("Mira"), person(" Mira ")), List.of(), LONG_NIGHT, List.of()))
				.withMessageContaining("\"Mira\"");
		var waiting = arrived(Kind.STORY, wholeStory());
		assertThatExceptionOfType(InvalidInputException.class).isThrownBy(() -> waiting.add(onlyPerson("Mira"), Known.NOTHING))
				.withMessageContaining("\"Mira\"");
	}

	@Test
	void every_opponent_says_who_they_are() {
		var ambush = fight("The hold", ANN.toString());

		refused(Kind.SCENE, scenes(new SceneParcel(ambush.scene(), List.of(), List.of(), List.of())))
				.withMessageContainingAll("1 opponent", "0", "equal");
		refused(Kind.SCENE, scenes(new SceneParcel(scene("The pier", List.of(), List.of()).scene(), List.of(), List.of(), List.of(ANN.toString()))))
				.withMessageContaining("fight");
	}

	@Test
	void a_suggestion_without_what_it_is_about_is_refused() {
		var pier = scene("The pier", List.of(), List.of());

		refused(Kind.PERSON, scenes()).withMessageContaining("person");
		refused(Kind.SCENE, scenes(scene(" ", List.of(), List.of()))).withMessage("The name of the scene is still empty");
		refused(Kind.SCENE, scenes(pier, pier)).withMessageContaining("2");
		refused(Kind.SESSION, scenes(pier)).withMessage("A new session needs a title");
		refused(Kind.STORY, onlyPerson("Mira")).withMessage("A new story needs a title");
		refused(Kind.STORY, new Parcel(COLD_HARBOUR, null, null, null, List.of(pier))).withMessageContaining("session");
		refused(Kind.PERSON, null);
	}

	@Test
	void a_suggestion_with_more_than_it_is_about_is_refused() {
		var pier = scene("The pier", List.of(), List.of());

		refused(Kind.PERSON, new Parcel(null, List.of(person("Mira")), List.of(), null, List.of(pier))).withMessageContaining("scene");
		refused(Kind.SCENE, new Parcel(null, List.of(), List.of(), LONG_NIGHT, List.of(pier))).withMessageContaining("session");
		refused(Kind.SESSION, new Parcel(COLD_HARBOUR, List.of(), List.of(), LONG_NIGHT, List.of())).withMessageContaining("story");
	}

	@Test
	void only_a_story_or_a_session_grows_and_what_it_is_stays() {
		var person = arrived(Kind.PERSON, onlyPerson("Mira"));
		var story = arrived(Kind.STORY, wholeStory());

		assertThatExceptionOfType(InvalidInputException.class).isThrownBy(() -> person.add(onlyPerson("Jonas"), STORY));
		assertThatExceptionOfType(InvalidInputException.class)
				.isThrownBy(() -> story.add(new Parcel(COLD_HARBOUR, null, null, null, null), Known.NOTHING));
		assertThatExceptionOfType(InvalidInputException.class)
				.isThrownBy(() -> story.add(new Parcel(null, null, null, LONG_NIGHT, null), Known.NOTHING));
		assertThatExceptionOfType(InvalidInputException.class).isThrownBy(() -> story.add(scenes(), Known.NOTHING));
	}

	@Test
	void a_blank_sheet_value_is_refused() {
		refused(Kind.PERSON, new Parcel(null, List.of(person("Mira", Map.of("body", " "))), null, null, null))
				.withMessageContainingAll("Mira", "\"body\"");
		refused(Kind.PERSON, new Parcel(null, List.of(person("Mira", Map.of("body", "\0 \0"))), null, null, null))
				.withMessageContainingAll("Mira", "\"body\"");
	}

	@Test
	void a_picture_cannot_be_brought_along() {
		var map = new BattleMap(10, 8, Ground.METAL, List.of(), List.of(), UUID.randomUUID());

		refused(Kind.SCENE, scenes(fight("The hold", map, ANN.toString()))).withMessageContaining("picture");
	}

	@Test
	void a_suggestion_has_a_size_that_can_still_be_read() {
		var long_ = "x".repeat(175_000);
		var person = new Named<>("Mira", new NewPerson(null, "Mira", long_, false, null, null, null, null, null, null, null, null, null, null, null, null));

		refused(Kind.PERSON, new Parcel(null, List.of(person), null, null, null)).withMessageContaining("too long");
	}

	@Test
	void it_is_incomplete_once_somebody_it_refers_to_is_gone() {
		var suggestion = arrived(Kind.SCENE, scenes(fight("The hold", ANN.toString())));

		assertThat(suggestion.isIncomplete(STORY)).isFalse();
		assertThat(suggestion.isIncomplete(Known.NOTHING)).isTrue();
		assertThat(arrived(Kind.STORY, wholeStory()).isIncomplete(Known.NOTHING)).isFalse();
	}

	private static ThrowableAssertAlternative<InvalidInputException> refused(Kind kind, Parcel parcel) {
		return assertThatExceptionOfType(InvalidInputException.class).isThrownBy(() -> arrived(kind, parcel));
	}

	private static Suggestion arrived(Kind kind, Parcel parcel) {
		return Suggestion.arrived(new GmId(UUID.randomUUID()), new Meant(kind, GameKeys.SHADOWRUN, null, null, null), null, parcel,
				kind == Kind.STORY ? Known.NOTHING : STORY, "Claude", Instant.EPOCH);
	}
}
