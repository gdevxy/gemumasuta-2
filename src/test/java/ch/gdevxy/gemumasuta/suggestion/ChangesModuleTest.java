package ch.gdevxy.gemumasuta.suggestion;

import static ch.gdevxy.gemumasuta.suggestion.Samples.onlyPerson;
import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatExceptionOfType;
import static org.assertj.core.api.Assertions.tuple;
import static org.awaitility.Awaitility.await;

import ch.gdevxy.gemumasuta.ruleset.GameKeys;
import ch.gdevxy.gemumasuta.script.BattleMap;
import ch.gdevxy.gemumasuta.script.Foe;
import ch.gdevxy.gemumasuta.script.Ground;
import ch.gdevxy.gemumasuta.script.Mood;
import ch.gdevxy.gemumasuta.script.Scripts;
import ch.gdevxy.gemumasuta.script.Scripts.NewScene;
import ch.gdevxy.gemumasuta.script.Scripts.NewSession;
import ch.gdevxy.gemumasuta.script.SessionId;
import ch.gdevxy.gemumasuta.script.SessionView.FightView;
import ch.gdevxy.gemumasuta.script.SessionView.SceneView;
import ch.gdevxy.gemumasuta.script.application.ScriptService;
import ch.gdevxy.gemumasuta.shared.GmId;
import ch.gdevxy.gemumasuta.shared.InvalidInputException;
import ch.gdevxy.gemumasuta.shared.NotFoundException;
import ch.gdevxy.gemumasuta.shared.StaleVersionException;
import ch.gdevxy.gemumasuta.suggestion.application.Arrival;
import ch.gdevxy.gemumasuta.suggestion.application.Inbox;
import ch.gdevxy.gemumasuta.suggestion.application.Keeping;
import ch.gdevxy.gemumasuta.suggestion.application.Keeping.Kept;
import ch.gdevxy.gemumasuta.suggestion.domain.Comparison;
import ch.gdevxy.gemumasuta.suggestion.domain.Field;
import ch.gdevxy.gemumasuta.suggestion.domain.Kind;
import ch.gdevxy.gemumasuta.suggestion.domain.Part;
import ch.gdevxy.gemumasuta.suggestion.domain.Review;
import ch.gdevxy.gemumasuta.suggestion.domain.Rewording;
import ch.gdevxy.gemumasuta.suggestion.domain.Rows;
import ch.gdevxy.gemumasuta.suggestion.domain.Standing;
import ch.gdevxy.gemumasuta.suggestion.domain.Standing.State;
import ch.gdevxy.gemumasuta.suggestion.domain.Story;
import ch.gdevxy.gemumasuta.suggestion.domain.Subject;
import ch.gdevxy.gemumasuta.suggestion.domain.Suggestion;
import ch.gdevxy.gemumasuta.suggestion.domain.Wish;
import ch.gdevxy.gemumasuta.world.CampaignId;
import ch.gdevxy.gemumasuta.world.WorldView.PersonView;
import ch.gdevxy.gemumasuta.world.WorldView.SecretView;
import ch.gdevxy.gemumasuta.world.Worlds;
import ch.gdevxy.gemumasuta.world.Worlds.NewPerson;
import ch.gdevxy.gemumasuta.world.Worlds.NewWorld;
import ch.gdevxy.gemumasuta.world.application.CampaignService;
import ch.gdevxy.gemumasuta.world.application.PeopleService;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.stream.Stream;
import org.assertj.core.api.ThrowableAssertAlternative;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;

@SuggestionIntegrationTest
class ChangesModuleTest {

	private final GmId gm = new GmId(UUID.randomUUID());
	private final GmId stranger = new GmId(UUID.randomUUID());
	private final UUID ann = UUID.randomUUID();
	private final UUID debt = UUID.randomUUID();

	@Autowired
	private Arrival arrival;
	@Autowired
	private Inbox inbox;
	@Autowired
	private Keeping keeping;
	@Autowired
	private Worlds worlds;
	@Autowired
	private Scripts scripts;
	@Autowired
	private CampaignService campaigns;
	@Autowired
	private PeopleService people;
	@Autowired
	private ScriptService sessions;

	private CampaignId story;
	private SessionId session;
	private UUID pier;

	@BeforeEach
	void a_story_with_a_scene() {
		story = worlds.create(gm, new NewWorld(GameKeys.SHADOWRUN, null, "Wet Neon", "A quiet job", "Tired", List.of("Bo"),
				List.of(new NewPerson(ann, "Ann", "Smuggler", false, "Money", "", "", "", "", List.of(), List.of(), "", Map.of("body", "4"), List.of(), List.of(), "")),
				List.of(new SecretView(debt, "Ann owes money."))));
		var fight = new FightView("Ambush", "Now!", "They flank.", "", List.of(), new BattleMap(10, 8, Ground.METAL, List.of()), List.of(new Foe(ann, "Ann", 1, 1)), List.of());
		var written = scripts.create(gm, new NewSession(story, "Friday", "", "It rains.", List.of(), List.of(new NewScene("The pier", "Docks", Mood.STREET, null,
				List.of("It rains on the pier.", "The ship is dark."), List.of(), List.of(), List.of(ann), List.of(debt), List.of(), fight))));
		session = written.id();
		pier = written.scenes().getFirst().id();
	}

	@Test
	void nothing_changes_before_it_is_kept() {
		var world = worlds.view(gm, story);
		var script = scripts.view(gm, session);

		var suggested = arrival.changes(gm, "Claude", story, wholeReview());

		assertThat(worlds.view(gm, story)).isEqualTo(world);
		assertThat(scripts.view(gm, session)).isEqualTo(script);
		assertThat(inbox.read(gm, suggested.id())).isEqualTo(suggested);
		assertThat(inbox.cards(gm)).singleElement().satisfies(card -> {
			assertThat(card.story()).isEqualTo("Wet Neon");
			assertThat(card.summary().kind()).isEqualTo(Kind.CHANGES);
			assertThat(card.summary().changes()).isEqualTo(6);
			assertThat(card.summary().about()).containsExactly("the story itself", "Ann", "a secret", "Friday", "The pier");
		});
	}

	@Test
	void keeping_all_of_it_changes_exactly_that() {
		var suggested = arrival.changes(gm, "Claude", story, wholeReview());

		var kept = keepAll(suggested);

		assertThat(kept).isEqualTo(new Kept(story, null, null, null));
		var world = worlds.view(gm, story);
		assertThat(world.campaign().tone()).isEqualTo("Loud");
		assertThat(world.campaign().title()).isEqualTo("Wet Neon");
		assertThat(world.campaign().players()).containsExactly("Bo");
		assertThat(world.people()).singleElement().satisfies(person -> {
			assertThat(person.wants()).isEqualTo("A way out");
			assertThat(person.sheet()).isEqualTo(Map.of("body", "4"));
		});
		assertThat(world.secrets()).containsExactly(new SecretView(debt, "Ann owes a boat."));
		var script = scripts.view(gm, session);
		assertThat(script.opening()).isEqualTo("It pours.");
		assertThat(script.scenes()).singleElement().satisfies(scene -> {
			assertThat(scene.readAloud()).containsExactly("It rains on the pier.", "The ship burns.");
			assertThat(scene.people()).containsExactly(ann);
			assertThat(scene.fight().twist()).isEqualTo("The lights go out.");
			assertThat(scene.fight().foes()).hasSize(1);
			assertThat(scene.fight().map().width()).isEqualTo(10);
		});
		assertThat(inbox.cards(gm)).isEmpty();
	}

	@Test
	void what_was_left_out_stays_as_it_is() {
		var suggested = arrival.changes(gm, "Claude", story, wholeReview());
		var comparison = open(suggested);

		var kept = keeping.keepChanges(gm, suggested.id(), ids(comparison, Field.FIGHT_TWIST), comparison.seen());

		assertThat(kept).isEqualTo(new Kept(story, session, null, pier));
		assertThat(scene().fight().twist()).isEqualTo("The lights go out.");
		assertThat(scene().readAloud()).containsExactly("It rains on the pier.", "The ship is dark.");
		assertThat(worlds.view(gm, story).campaign().tone()).isEqualTo("Tired");
		assertThat(inbox.cards(gm)).isEmpty();
	}

	@Test
	void keeping_leads_to_what_was_changed() {
		var onlyAnn = arrival.changes(gm, "Claude", story, review(wish(Subject.PERSON, ann, Field.WANTS, "A way out")));
		var onlyFriday = arrival.changes(gm, "Claude", story,
				review(wish(Subject.SESSION, session.value(), Field.OPENING, "It pours."), wish(Subject.SCENE, pier, Field.PLACE, "Harbour")));

		assertThat(keepAll(onlyAnn)).isEqualTo(new Kept(story, null, ann, null));
		assertThat(keepAll(onlyFriday)).isEqualTo(new Kept(story, session, null, null));
	}

	@Test
	void what_the_game_master_wrote_meanwhile_is_not_lost() {
		var suggested = arrival.changes(gm, "Claude", story, new Review(List.of(), List.of(new Rewording(pier.toString(), "is dark", "burns", null))));
		rewriteScene("Quay 9", List.of("The gulls are asleep.", "It rains on the pier.", "The ship is dark."));

		keepAll(suggested);

		assertThat(scene().place()).isEqualTo("Quay 9");
		assertThat(scene().readAloud()).containsExactly("The gulls are asleep.", "It rains on the pier.", "The ship burns.");
	}

	@Test
	void a_text_the_game_master_changed_since_says_so_and_can_still_be_replaced() {
		var suggested = arrival.changes(gm, "Claude", story, new Review(List.of(), List.of(new Rewording(pier.toString(), "is dark", "burns", null))));
		rewriteScene("Docks", List.of("It rains on the pier.", "The ship is mine."));

		assertThat(open(suggested).standings()).singleElement().satisfies(standing -> {
			assertThat(standing.state()).isEqualTo(State.CHANGED_SINCE);
			assertThat(standing.now()).isEqualTo(Rows.of("The ship is mine."));
		});
		keepAll(suggested);
		assertThat(scene().readAloud()).containsExactly("It rains on the pier.", "The ship burns.");
	}

	@Test
	void what_the_game_master_writes_while_the_assistant_thinks_is_marked_and_not_chosen() {
		var thought = new Review(List.of(wish(Subject.SCENE, pier, Field.PLACE, "Harbour"), wish(Subject.PERSON, ann, Field.WANTS, "A way out")), List.of());
		rewriteScene("Quay 9", List.of("It rains on the pier.", "The ship is dark."));

		var suggested = arrival.changes(gm, "Claude", story, thought);

		assertThat(open(suggested).standings()).extracting(standing -> standing.change().field(), Standing::state, standing -> standing.now().all())
				.containsExactly(tuple(Field.WANTS, State.FITS, List.of(List.of("Money"))), tuple(Field.PLACE, State.CHANGED_SINCE, List.of(List.of("Quay 9"))));
	}

	@Test
	void an_edit_after_the_page_was_opened_is_never_overwritten_unseen() {
		var suggested = arrival.changes(gm, "Claude", story, wholeReview());
		var before = open(suggested);
		rewriteScene("Docks", List.of("It rains on the pier.", "The ship is mine."));

		assertThatExceptionOfType(StaleVersionException.class).isThrownBy(() -> keeping.keepChanges(gm, suggested.id(), all(before), before.seen()));

		assertThat(scene().readAloud()).contains("The ship is mine.");
		assertThat(worlds.view(gm, story).campaign().tone()).isEqualTo("Tired");
		assertThat(inbox.cards(gm)).hasSize(1);
	}

	@Test
	void what_is_gone_or_already_so_is_shown_and_does_not_stop_the_rest() {
		var suggested = arrival.changes(gm, "Claude", story, wholeReview());
		people.remove(gm, story, ann);
		worlds.revise(gm, story, new SecretView(debt, "Ann owes a boat."));

		var comparison = open(suggested);

		assertThat(comparison.standings()).extracting(Standing::state)
				.containsExactly(State.FITS, State.ALREADY_SO, State.FITS, State.FITS, State.FITS, State.GONE);
		assertThat(comparison.standings().getLast().target().name()).isEqualTo("Ann");
		assertThatExceptionOfType(InvalidInputException.class).isThrownBy(() -> keeping.keepChanges(gm, suggested.id(), all(comparison), comparison.seen()));
		keeping.keepChanges(gm, suggested.id(), ids(comparison, Field.TONE, Field.OPENING), comparison.seen());
		assertThat(worlds.view(gm, story).campaign().tone()).isEqualTo("Loud");
	}

	@Test
	void keeping_fails_as_a_whole() {
		var suggested = arrival.changes(gm, "Claude", story, wholeReview());
		var comparison = open(suggested);
		var unknown = List.of(comparison.standings().getFirst().change().id(), UUID.randomUUID());

		assertThatExceptionOfType(InvalidInputException.class).isThrownBy(() -> keeping.keepChanges(gm, suggested.id(), unknown, comparison.seen()));
		assertThatExceptionOfType(InvalidInputException.class).isThrownBy(() -> keeping.keepChanges(gm, suggested.id(), List.of(), comparison.seen()));

		assertThat(worlds.view(gm, story).campaign().tone()).isEqualTo("Tired");
		assertThat(inbox.cards(gm)).hasSize(1);
	}

	@Test
	void what_could_not_be_stored_is_refused_on_arrival() {
		refused(review(wish(Subject.PERSON, ann, Field.NAME, " "))).withMessageContainingAll("The person \"Ann\"", "empty");
		refused(review(wish(Subject.SECRET, debt, Field.SECRET, "x".repeat(5_001)))).withMessageContaining("5000");
		refused(review(new Wish(Subject.PERSON, ann.toString(), readAs(ann), Map.of(Field.SHEET, new Rows(List.of(List.of("metatype", "Robot")))), null)))
				.withMessageContainingAll("Metatype", "Human, Elf");
		refused(review(new Wish(Subject.PERSON, ann.toString(), readAs(ann), Map.of(Field.SHEET, new Rows(List.of(List.of("sanity", "5")))), null)))
				.withMessageContaining("sanity");
		refused(review(wish(Subject.PERSON, ann, Field.WANTS, "Money  "))).withMessageContaining("stay as it is");

		assertThat(inbox.cards(gm)).isEmpty();
	}

	@Test
	void the_same_review_sent_again_waits_once_whatever_happened_to_the_story() {
		var first = arrival.changes(gm, "Claude", story, wholeReview());
		worlds.revise(gm, story, new SecretView(debt, "Ann owes nothing."));

		assertThat(arrival.changes(gm, "Claude", story, wholeReview())).isEqualTo(first);
		assertThat(inbox.cards(gm)).hasSize(1);
	}

	@Test
	void changes_are_not_kept_like_something_new_and_the_other_way_round() {
		var changes = arrival.changes(gm, "Claude", story, wholeReview());
		var person = arrival.person(gm, "Claude", story, onlyPerson("Mira"));

		assertThatExceptionOfType(InvalidInputException.class).isThrownBy(() -> keeping.keep(gm, changes.id(), changes.contents(), changes.version()));
		assertThatExceptionOfType(InvalidInputException.class).isThrownBy(() -> keeping.keepChanges(gm, person.id(), List.of(UUID.randomUUID()), 0));
		assertThatExceptionOfType(InvalidInputException.class).isThrownBy(() -> arrival.add(gm, changes.id(), onlyPerson("Mira")));

		assertThat(inbox.cards(gm)).hasSize(2);
	}

	@Test
	void somebody_else_finds_nothing_to_change_or_to_keep() {
		assertThatExceptionOfType(NotFoundException.class).isThrownBy(() -> arrival.changes(stranger, "Claude", story, wholeReview()));
		var suggested = arrival.changes(gm, "Claude", story, wholeReview());
		var comparison = open(suggested);

		assertThatExceptionOfType(NotFoundException.class).isThrownBy(() -> inbox.open(stranger, suggested.id()));
		assertThatExceptionOfType(NotFoundException.class).isThrownBy(() -> keeping.keepChanges(stranger, suggested.id(), all(comparison), comparison.seen()));

		assertThat(worlds.view(gm, story).campaign().tone()).isEqualTo("Tired");
	}

	@Test
	void something_in_another_story_cannot_be_changed_or_referred_to() {
		var elsewhere = UUID.randomUUID();
		worlds.create(gm, new NewWorld(GameKeys.SHADOWRUN, null, "Other", "", "", List.of(), List.of(),
				List.of(new SecretView(elsewhere, "Not yours."))));

		refused(review(wish(Subject.SECRET, elsewhere, Field.SECRET, "Mine."))).withMessageContaining(elsewhere.toString());
		refused(review(wish(Subject.SCENE, pier, Field.SCENE_SECRETS, elsewhere.toString()))).withMessageContaining(elsewhere.toString());
	}

	@Test
	void a_reference_to_somebody_who_was_removed_since_is_left_out() {
		var bob = UUID.randomUUID();
		worlds.add(gm, story, new NewPerson(bob, "Bob", "", false, "", "", "", "", "", List.of(), List.of(), "", Map.of(), List.of(), List.of(), ""));
		var suggested = arrival.changes(gm, "Claude", story,
				review(new Wish(Subject.SCENE, pier.toString(), readAs(pier), Map.of(Field.SCENE_PEOPLE, Rows.ofEach(List.of(ann.toString(), bob.toString()))), null)));
		assertThat(inbox.open(gm, suggested.id()).incomplete()).isFalse();

		people.remove(gm, story, bob);

		assertThat(inbox.open(gm, suggested.id()).incomplete()).isTrue();
	}

	@Test
	void it_stays_when_a_session_is_removed_and_goes_with_its_story() {
		var suggested = arrival.changes(gm, "Claude", story, wholeReview());

		sessions.remove(gm, session);
		assertThat(open(suggested).standings()).extracting(Standing::state)
				.containsExactly(State.FITS, State.FITS, State.FITS, State.GONE, State.GONE, State.GONE);

		campaigns.remove(gm, story);
		await().untilAsserted(() -> assertThat(inbox.cards(gm)).isEmpty());
	}

	@Test
	void a_person_keeps_their_portrait() {
		var portrait = UUID.randomUUID();
		worlds.givePortrait(gm, story, ann, portrait);

		keepAll(arrival.changes(gm, "Claude", story, wholeReview()));

		assertThat(worlds.view(gm, story).people()).extracting(PersonView::portraitId).containsExactly(portrait);
	}

	private Review wholeReview() {
		return new Review(List.of(wish(Subject.STORY, story.value(), Field.TONE, "Loud"), wish(Subject.PERSON, ann, Field.WANTS, "A way out"),
				wish(Subject.SESSION, session.value(), Field.OPENING, "It pours."), wish(Subject.SCENE, pier, Field.FIGHT_TWIST, "The lights go out.")),
				List.of(new Rewording(debt.toString(), "money", "a boat", "Shorter."), new Rewording(pier.toString(), "is dark", "burns", null)));
	}

	private static Review review(Wish... wishes) {
		return new Review(List.of(wishes), List.of());
	}

	private Wish wish(Subject subject, UUID id, Field field, String text) {
		return new Wish(subject, id.toString(), readAs(id), Map.of(field, Rows.of(text)), null);
	}

	/** As an assistant would who reads it right now. What is in another story was never read. */
	private String readAs(UUID id) {
		return Stream.of(Story.of(worlds.view(gm, story)), Story.of(scripts.view(gm, session)))
				.flatMap(read -> read.parts().stream()).filter(part -> part.target().id().equals(id)).map(Part::readAs).findFirst().orElse("");
	}

	private Comparison open(Suggestion suggestion) {
		return inbox.open(gm, suggestion.id()).comparison();
	}

	private Kept keepAll(Suggestion suggestion) {
		var comparison = open(suggestion);
		return keeping.keepChanges(gm, suggestion.id(), all(comparison), comparison.seen());
	}

	private static List<UUID> all(Comparison comparison) {
		return comparison.standings().stream().map(standing -> standing.change().id()).toList();
	}

	private static List<UUID> ids(Comparison comparison, Field... fields) {
		return comparison.standings().stream().map(Standing::change).filter(change -> List.of(fields).contains(change.field())).map(change -> change.id()).toList();
	}

	private SceneView scene() {
		return scripts.view(gm, session).scenes().getFirst();
	}

	private void rewriteScene(String place, List<String> readAloud) {
		var now = scene();
		sessions.rewriteScene(gm, session, pier, new NewScene(now.name(), place, now.mood(), now.atmosphere(), readAloud, now.lookCloser(), now.notes(), now.people(), now.secrets(),
				now.moments(), now.fight()), now.version());
	}

	private ThrowableAssertAlternative<InvalidInputException> refused(Review review) {
		return assertThatExceptionOfType(InvalidInputException.class).isThrownBy(() -> arrival.changes(gm, "Claude", story, review));
	}
}
