package ch.gdevxy.gemumasuta.suggestion.domain;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatExceptionOfType;

import ch.gdevxy.gemumasuta.ruleset.GameKeys;
import ch.gdevxy.gemumasuta.script.Atmosphere;
import ch.gdevxy.gemumasuta.script.BattleMap;
import ch.gdevxy.gemumasuta.script.DayTime;
import ch.gdevxy.gemumasuta.script.Detail;
import ch.gdevxy.gemumasuta.script.Ground;
import ch.gdevxy.gemumasuta.script.Mood;
import ch.gdevxy.gemumasuta.script.Season;
import ch.gdevxy.gemumasuta.script.SessionId;
import ch.gdevxy.gemumasuta.script.SessionView;
import ch.gdevxy.gemumasuta.script.SessionView.FightView;
import ch.gdevxy.gemumasuta.script.SessionView.SceneView;
import ch.gdevxy.gemumasuta.script.Weather;
import ch.gdevxy.gemumasuta.shared.InvalidInputException;
import ch.gdevxy.gemumasuta.suggestion.domain.Standing.Place;
import ch.gdevxy.gemumasuta.suggestion.domain.Standing.State;
import ch.gdevxy.gemumasuta.world.CampaignId;
import ch.gdevxy.gemumasuta.world.WorldView;
import ch.gdevxy.gemumasuta.world.WorldView.CampaignView;
import ch.gdevxy.gemumasuta.world.WorldView.PersonView;
import ch.gdevxy.gemumasuta.world.WorldView.SecretView;
import java.util.Arrays;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Set;
import java.util.UUID;
import org.assertj.core.api.ThrowableAssertAlternative;
import org.junit.jupiter.api.Test;

class ReviewTest {

	private static final CampaignId STORY = CampaignId.random();
	private static final UUID ANN = UUID.randomUUID();
	private static final UUID DEBT = UUID.randomUUID();
	private static final SessionId FRIDAY = SessionId.random();
	private static final UUID PIER = UUID.randomUUID();
	private static final UUID HOLD = UUID.randomUUID();

	private static final List<String> PARAGRAPHS = List.of("It rains on the pier.", "The ship is dark.", "Somebody coughs.");

	@Test
	void what_becomes_different_is_a_change_and_everything_else_is_not_mentioned() {
		var changes = changes(wish(Subject.PERSON, ANN, Map.of(Field.WANTS, Rows.of("A way out")), "She had no aim."));

		assertThat(changes).singleElement().satisfies(change -> {
			assertThat(change.target()).isEqualTo(new Target(Subject.PERSON, ANN, null, "Ann"));
			assertThat(change.field()).isEqualTo(Field.WANTS);
			assertThat(change.before()).isEqualTo(Rows.of("Money"));
			assertThat(change.after()).isEqualTo(Rows.of("A way out"));
			assertThat(change.reason()).isEqualTo("She had no aim.");
		});
	}

	@Test
	void a_list_of_the_same_length_is_a_change_for_each_entry_that_differs() {
		var changes = changes(wish(Subject.SCENE, PIER, Map.of(Field.READ_ALOUD, Rows.ofEach(List.of("It snows on the pier.", "The ship is dark.", "Somebody laughs."))), null));

		assertThat(changes).extracting(Change::entry).containsExactly(Entry.of(0, Rows.ofEach(PARAGRAPHS)), Entry.of(2, Rows.ofEach(PARAGRAPHS)));
		assertThat(changes).extracting(Change::after).containsExactly(Rows.of("It snows on the pier."), Rows.of("Somebody laughs."));
	}

	@Test
	void a_list_that_grows_shrinks_or_is_put_in_another_order_changes_as_a_whole() {
		for (var other : List.of(List.of("It rains on the pier.", "The ship is dark."), List.of("The ship is dark.", "It rains on the pier.", "Somebody coughs."))) {
			assertThat(changes(wish(Subject.SCENE, PIER, Map.of(Field.READ_ALOUD, Rows.ofEach(other)), null))).singleElement().satisfies(change -> {
				assertThat(change.entry()).isNull();
				assertThat(change.before().texts()).isEqualTo(PARAGRAPHS);
				assertThat(change.after().texts()).isEqualTo(other);
			});
		}
	}

	@Test
	void a_sheet_changes_value_by_value() {
		var changes = changes(wish(Subject.PERSON, ANN, Map.of(Field.SHEET, new Rows(List.of(List.of("body", "5"), List.of("agility", ""), List.of("logic", "3")))), null));

		assertThat(changes).extracting(Change::key).containsExactlyInAnyOrder("body", "agility", "logic");
		assertThat(changes).filteredOn(change -> change.key().equals("agility")).extracting(Change::after).containsExactly(Rows.NONE);
		assertThat(changes).filteredOn(change -> change.key().equals("logic")).extracting(Change::before).containsExactly(Rows.NONE);
	}

	@Test
	void a_rewording_changes_the_one_text_its_words_are_in() {
		var changes = changes(rewording(PIER, "is dark", "burns", "Livelier."));

		assertThat(changes).singleElement().satisfies(change -> {
			assertThat(change.field()).isEqualTo(Field.READ_ALOUD);
			assertThat(change.entry()).isEqualTo(Entry.of(1, Rows.ofEach(PARAGRAPHS)));
			assertThat(change.after()).isEqualTo(Rows.of("The ship burns."));
			assertThat(change.reason()).isEqualTo("Livelier.");
		});
	}

	@Test
	void several_rewordings_of_one_text_are_one_change_and_each_counts_from_what_is_written_now() {
		var changes = changes(rewording(PIER, "It rains", "The pier waits", "First."), rewording(PIER, "on the pier", "in the rain", "Second."),
				rewording(PIER, "coughs", "laughs", null));

		assertThat(changes).extracting(Change::after).containsExactly(Rows.of("The pier waits in the rain."), Rows.of("Somebody laughs."));
		assertThat(changes).extracting(Change::reason).containsExactly("First.\nSecond.", "");
	}

	@Test
	void words_that_are_not_there_once_are_refused_with_what_to_do() {
		refused(rewording(PIER, "is bright", "burns", null)).withMessageContainingAll("\"is bright\"", "the scene \"The pier\"", "exactly");
		refused(rewording(PIER, "the", "a", null)).withMessageContainingAll("2 times", "readAloud", "notes", "around it");
		refused(rewording(PIER, " ", "a", null)).withMessageContaining("which words");
		refused(rewording(PIER, "is dark", "is dark", null)).withMessageContaining("stay as it is");
		refused(rewording(PIER, "ship is", "boat is", null), rewording(PIER, "is dark", "burns", null)).withMessageContaining("Make them one");
	}

	@Test
	void what_would_stay_the_same_is_refused() {
		refused(wish(Subject.PERSON, ANN, Map.of(Field.WANTS, Rows.of("Money")), null)).withMessageContainingAll("\"wants\"", "\"Ann\"", "Leave it out");
		refused(wish(Subject.PERSON, ANN, Map.of(), null)).withMessageContaining("Nothing is changed");
		refusedOf(new Review(List.of(), List.of())).withMessageContaining("nothing to change");
	}

	@Test
	void what_does_not_belong_together_is_refused() {
		refused(wish(Subject.PERSON, PIER, Map.of(Field.WANTS, Rows.of("Out")), null)).withMessageContainingAll("the scene \"The pier\"", "not of the person");
		refused(wish(Subject.PERSON, UUID.randomUUID(), Map.of(Field.WANTS, Rows.of("Out")), null)).withMessageContaining("read_story");
		refused(wish(Subject.SCENE, PIER, Map.of(Field.FIGHT_PLAN, Rows.of("They flank.")), null)).withMessageContaining("Nobody fights");
		refused(wish(Subject.SCENE, PIER, Map.of(Field.SCENE_PEOPLE, Rows.of(DEBT.toString())), null)).withMessageContaining("not the id of anybody");
		refusedOf(new Review(List.of(new Wish(Subject.SCENE, PIER.toString(), readAs(PIER), Map.of(Field.PLACE, Rows.of("Docks")), null),
				new Wish(Subject.SCENE, PIER.toString(), readAs(PIER), Map.of(Field.PLACE, Rows.of("Harbour")), null)), List.of())).withMessageContaining("given twice");
		refusedOf(new Review(List.of(new Wish(Subject.SCENE, PIER.toString(), readAs(PIER), Map.of(Field.READ_ALOUD, Rows.of("Rain.")), null)),
				List.of(new Rewording(PIER.toString(), "coughs", "laughs", null)))).withMessageContaining("one of the two");
	}

	@Test
	void changes_come_in_the_order_of_the_story() {
		var review = new Review(List.of(new Wish(Subject.SCENE, HOLD.toString(), readAs(HOLD), Map.of(Field.FIGHT_PLAN, Rows.of("They hide."), Field.PLACE, Rows.of("Below")), null),
				new Wish(Subject.STORY, STORY.value().toString(), readAs(STORY.value()), Map.of(Field.TONE, Rows.of("Loud")), null),
				new Wish(Subject.SESSION, FRIDAY.value().toString(), readAs(FRIDAY.value()), Map.of(Field.OPENING, Rows.of("It pours.")), null)),
				List.of(new Rewording(DEBT.toString(), "money", "a boat", null)));

		assertThat(changesOf(review)).extracting(Change::field)
				.containsExactly(Field.TONE, Field.SECRET, Field.OPENING, Field.PLACE, Field.FIGHT_PLAN);
	}

	@Test
	void a_change_fits_until_the_game_master_writes_something_else_there() {
		var changes = changes(rewording(PIER, "is dark", "burns", null));

		assertThat(standing(changes, PARAGRAPHS).state()).isEqualTo(State.FITS);
		assertThat(standing(changes, List.of("Mine.", "The ship is dark.", "Mine too.")).state()).isEqualTo(State.FITS);
		assertThat(standing(changes, List.of("It rains on the pier.", "The ship burns.", "Somebody coughs.")).state()).isEqualTo(State.ALREADY_SO);
		assertThat(standing(changes, List.of("It rains on the pier.", "The ship sinks.", "Somebody coughs."))).satisfies(standing -> {
			assertThat(standing.state()).isEqualTo(State.CHANGED_SINCE);
			assertThat(standing.now()).isEqualTo(Rows.of("The ship sinks."));
		});
	}

	@Test
	void a_paragraph_that_moved_is_found_again() {
		var changes = changes(rewording(PIER, "is dark", "burns", null));

		var moved = Comparison.of(changes, story(List.of("Before.", "It rains on the pier.", "The ship is dark.", "Somebody coughs.")));

		assertThat(moved.standings().getFirst().state()).isEqualTo(State.FITS);
		assertThat(moved.with(List.of(changes.getFirst().id())).getFirst().toScene().readAloud())
				.containsExactly("Before.", "It rains on the pier.", "The ship burns.", "Somebody coughs.");
	}

	@Test
	void a_place_counts_from_where_the_paragraph_is_now() {
		var changes = changes(rewording(PIER, "is dark", "burns", null));

		assertThat(standing(changes, List.of("Before.", "It rains on the pier.", "The ship is dark.", "Somebody coughs.")).place()).isEqualTo(new Place(2, 4));
		assertThat(standing(changes, List.of("Before.", "It rains on the pier.", "The ship sinks.", "Somebody coughs."))).satisfies(standing -> {
			assertThat(standing.place()).isEqualTo(new Place(2, 4));
			assertThat(standing.state()).isEqualTo(State.CHANGED_SINCE);
		});
		assertThat(standing(changes, List.of("It rains on the pier.")).place()).isNull();
	}

	@Test
	void another_paragraph_is_never_taken_for_the_one_that_was_removed() {
		var changes = changes(rewording(PIER, "is dark", "burns", null));

		assertThat(standing(changes, List.of("It rains on the pier.", "Somebody coughs.", "A gull lands.")).state()).isEqualTo(State.GONE);
		assertThat(standing(changes, List.of("The ship sinks.", "Somebody coughs.", "A gull lands.")).state()).isEqualTo(State.GONE);
	}

	@Test
	void two_changes_never_meet_in_one_paragraph() {
		var changes = changes(rewording(PIER, "rains", "snows", null), rewording(PIER, "is dark", "burns", null), rewording(PIER, "coughs", "laughs", null));

		for (var now : List.of(List.of("The ship is dark.", "A gull lands.", "Somebody coughs."), List.of("Somebody coughs.", "A gull lands.", "A dog barks."),
				List.of("The ship is dark.", "The ship is dark."), List.of("A gull lands."), PARAGRAPHS.reversed())) {
			var places = Comparison.of(changes, story(now)).standings().stream().map(Standing::place).filter(Objects::nonNull).toList();
			assertThat(places).as(now.toString()).doesNotHaveDuplicates();
		}
	}

	@Test
	void equal_paragraphs_keep_their_order_when_one_is_added_before_them() {
		var entry = Entry.of(0, Rows.ofEach(List.of("Silence.", "Silence.")));

		assertThat(entry.in(Rows.ofEach(List.of("Before.", "Silence.", "Silence.")))).isEqualTo(1);
	}

	@Test
	void what_was_edited_after_it_was_read_does_not_fit_although_nobody_touched_it_since() {
		var read = readAs(PIER);
		var edited = story(List.of("Mine.", "The ship is dark.", "Somebody coughs."));
		var review = new Review(List.of(new Wish(Subject.SCENE, PIER.toString(), read,
				Map.of(Field.READ_ALOUD, Rows.ofEach(List.of("It rains on the pier.", "The ship is dark.", "Somebody laughs.")), Field.PLACE, Rows.of("Docks")), null)),
				List.of(new Rewording(PIER.toString(), "It turns", "It waits", null)));

		var changes = review.against(edited).stream().flatMap(revision -> revision.changesTo(revision.then()).stream()).toList();
		var standings = Comparison.of(changes, edited).standings();

		assertThat(standings).filteredOn(standing -> standing.change().field() == Field.READ_ALOUD).hasSize(2)
				.allSatisfy(standing -> assertThat(standing.state()).isEqualTo(State.CHANGED_SINCE));
		assertThat(standings).filteredOn(standing -> standing.change().field() != Field.READ_ALOUD).hasSize(2)
				.allSatisfy(standing -> assertThat(standing.state()).isEqualTo(State.FITS));
	}

	@Test
	void every_field_that_was_edited_is_noticed_and_the_order_of_a_sheet_is_not() {
		for (var part : story(PARAGRAPHS).parts()) {
			for (var field : part.words().keySet()) {
				var edited = part.with(Map.of(field, new Rows(List.of(List.of("Another", "one")))));
				assertThat(part.words().keySet()).filteredOn(other -> !edited.isStillReadAs(part.readAs(), other)).containsExactly(field);
			}
		}
		var ann = story(PARAGRAPHS).find(ANN).orElseThrow();
		assertThat(ann.with(Map.of(Field.SHEET, new Rows(ann.words().get(Field.SHEET).all().reversed()))).readAs()).isEqualTo(ann.readAs());
	}

	@Test
	void whoever_does_not_say_what_they_read_is_told_where_it_is() {
		for (var readAs : Arrays.asList(null, " ", readAs(ANN).substring(1), readAs(PIER) + "x")) {
			refusedOf(new Review(List.of(new Wish(Subject.PERSON, ANN.toString(), readAs, Map.of(Field.WANTS, Rows.of("Out")), null)), List.of()))
					.withMessageContainingAll("\"readAs\"", "the person \"Ann\"", "read_story");
		}
	}

	@Test
	void a_paragraph_or_a_scene_that_is_gone_leaves_nothing_to_change() {
		var changes = changes(rewording(PIER, "is dark", "burns", null));

		assertThat(standing(changes, List.of("It rains on the pier.")).state()).isEqualTo(State.GONE);
		var without = Comparison.of(changes, new Story(List.of(), Known.NOTHING));
		assertThat(without.standings().getFirst()).satisfies(standing -> {
			assertThat(standing.state()).isEqualTo(State.GONE);
			assertThat(standing.target().name()).isEqualTo("The pier");
		});
		assertThatExceptionOfType(InvalidInputException.class).isThrownBy(() -> without.with(List.of(changes.getFirst().id())));
	}

	@Test
	void only_the_chosen_changes_are_made() {
		var changes = changes(rewording(PIER, "rains", "snows", null), rewording(PIER, "is dark", "burns", null), rewording(PIER, "turns", "waits", null));

		var parts = Comparison.of(changes, story(PARAGRAPHS)).with(List.of(changes.getFirst().id(), changes.getLast().id()));

		assertThat(parts).singleElement().satisfies(part -> {
			assertThat(part.toScene().readAloud()).containsExactly("It snows on the pier.", "The ship is dark.", "Somebody coughs.");
			assertThat(part.toScene().notes()).containsExactly(new Detail("Tide", "It waits at the full moon."));
			assertThat(part.version()).isEqualTo(3);
		});
	}

	@Test
	void changing_the_words_of_a_fight_keeps_its_map() {
		var changes = changes(wish(Subject.SCENE, HOLD, Map.of(Field.FIGHT_TWIST, Rows.of("The lights go out.")), null));

		var hold = Comparison.of(changes, story(PARAGRAPHS)).with(List.of(changes.getFirst().id())).getFirst().toScene();

		assertThat(hold.fight().twist()).isEqualTo("The lights go out.");
		assertThat(hold.fight().plan()).isEqualTo("They flank.");
		assertThat(hold.fight().map()).isEqualTo(new BattleMap(10, 8, Ground.METAL, List.of()));
	}

	@Test
	void what_is_unknown_of_an_atmosphere_is_an_empty_text() {
		var onlyTime = new Atmosphere(DayTime.DAY, null, null);

		assertThat(Rows.ofAtmosphere(onlyTime).all()).containsExactly(List.of("DAY", "", ""));
		assertThat(Rows.ofAtmosphere(onlyTime).atmosphere()).isEqualTo(onlyTime);
	}

	@Test
	void an_atmosphere_changes_as_a_whole() {
		var snowyNight = List.of("NIGHT", "WINTER", "SNOW");
		var changes = changes(wish(Subject.SCENE, PIER, Map.of(Field.ATMOSPHERE, new Rows(List.of(snowyNight))), null));

		var comparison = Comparison.of(changes, story(PARAGRAPHS));

		assertThat(changes).singleElement().satisfies(change -> {
			assertThat(change.before().all()).isEmpty();
			assertThat(change.after().all()).containsExactly(snowyNight);
		});
		assertThat(comparison.standings()).extracting(Standing::state).containsExactly(State.FITS);
		assertThat(comparison.with(List.of(changes.getFirst().id())).getFirst().toScene().atmosphere())
				.isEqualTo(new Atmosphere(DayTime.NIGHT, Season.WINTER, Weather.SNOW));
	}

	@Test
	void what_was_seen_differs_once_something_it_is_about_does() {
		var changes = changes(rewording(PIER, "is dark", "burns", null));
		var seen = Comparison.of(changes, story(PARAGRAPHS)).seen();

		assertThat(Comparison.of(changes, story(List.of("Mine.", "The ship is dark.", "Mine too."))).seen()).isEqualTo(seen);
		assertThat(Comparison.of(changes, story(List.of("It rains on the pier.", "The ship sinks.", "Somebody coughs."))).seen()).isNotEqualTo(seen);
	}

	private static List<Change> changesOf(Review review) {
		return review.against(story(PARAGRAPHS)).stream().flatMap(revision -> revision.changesTo(revision.then()).stream()).toList();
	}

	private static List<Change> changes(Object... parts) {
		return changesOf(review(parts));
	}

	private static Review review(Object... parts) {
		return new Review(List.of(parts).stream().filter(Wish.class::isInstance).map(Wish.class::cast).toList(),
				List.of(parts).stream().filter(Rewording.class::isInstance).map(Rewording.class::cast).toList());
	}

	private static Wish wish(Subject subject, UUID id, Map<Field, Rows> words, String reason) {
		return new Wish(subject, id.toString(), readAs(id), words, reason);
	}

	/** Of the story as it is, and of anything else that is not in it. */
	private static String readAs(UUID id) {
		return story(PARAGRAPHS).find(id).map(Part::readAs).orElse("");
	}

	private static Rewording rewording(UUID id, String now, String instead, String reason) {
		return new Rewording(id.toString(), now, instead, reason);
	}

	private static Standing standing(List<Change> changes, List<String> readAloud) {
		return Comparison.of(changes, story(readAloud)).standings().getFirst();
	}

	private static ThrowableAssertAlternative<InvalidInputException> refused(Object... parts) {
		return refusedOf(review(parts));
	}

	private static ThrowableAssertAlternative<InvalidInputException> refusedOf(Review review) {
		return assertThatExceptionOfType(InvalidInputException.class).isThrownBy(() -> changesOf(review));
	}

	private static Story story(List<String> readAloud) {
		var world = new WorldView(new CampaignView(STORY, GameKeys.SHADOWRUN, null, "Wet Neon", "A quiet job", "Tired", List.of(), 1),
				List.of(new PersonView(ANN, "Ann", "Smuggler", false, "Money", "", "", "", "", List.of(), List.of(), "", Map.of("body", "4", "agility", "2"),
						List.of(), List.of(), "", null, null, 2)),
				List.of(new SecretView(DEBT, "Ann owes money.")), List.of());
		var pier = new SceneView(PIER, "The pier", "", Mood.STREET, null, null, readAloud, List.of(), List.of(new Detail("Tide", "It turns at the full moon.")),
				List.of(ANN), List.of(), List.of(), null, 3);
		var hold = new SceneView(HOLD, "The hold", "", Mood.INDUSTRIAL, null, null, List.of(), List.of(), List.of(), List.of(), List.of(), List.of(),
				new FightView("Ambush", "Now!", "They flank.", "", List.of(), new BattleMap(10, 8, Ground.METAL, List.of()), List.of(), List.of()), 1);
		return Story.of(world, new Known(Set.of(ANN), Set.of(DEBT)),
				List.of(new SessionView(FRIDAY, STORY, 1, "Friday", "", "It rains.", List.of(), List.of(pier, hold), 1)));
	}
}
