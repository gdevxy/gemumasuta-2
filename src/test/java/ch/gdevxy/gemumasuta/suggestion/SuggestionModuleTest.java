package ch.gdevxy.gemumasuta.suggestion;

import static ch.gdevxy.gemumasuta.suggestion.Samples.COLD_HARBOUR;
import static ch.gdevxy.gemumasuta.suggestion.Samples.LONG_NIGHT;
import static ch.gdevxy.gemumasuta.suggestion.Samples.fight;
import static ch.gdevxy.gemumasuta.suggestion.Samples.onlyPerson;
import static ch.gdevxy.gemumasuta.suggestion.Samples.person;
import static ch.gdevxy.gemumasuta.suggestion.Samples.personWithSecret;
import static ch.gdevxy.gemumasuta.suggestion.Samples.scene;
import static ch.gdevxy.gemumasuta.suggestion.Samples.scenes;
import static ch.gdevxy.gemumasuta.suggestion.Samples.secret;
import static ch.gdevxy.gemumasuta.suggestion.Samples.wholeStory;
import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatExceptionOfType;
import static org.awaitility.Awaitility.await;

import ch.gdevxy.gemumasuta.ruleset.GameKey;
import ch.gdevxy.gemumasuta.ruleset.GameKeys;
import ch.gdevxy.gemumasuta.script.BattleMap;
import ch.gdevxy.gemumasuta.script.Ground;
import ch.gdevxy.gemumasuta.script.Mood;
import ch.gdevxy.gemumasuta.script.Scripts;
import ch.gdevxy.gemumasuta.script.Scripts.NewScene;
import ch.gdevxy.gemumasuta.script.Scripts.NewSession;
import ch.gdevxy.gemumasuta.script.SessionId;
import ch.gdevxy.gemumasuta.script.SessionView.SceneView;
import ch.gdevxy.gemumasuta.script.application.ScriptService;
import ch.gdevxy.gemumasuta.shared.GmId;
import ch.gdevxy.gemumasuta.shared.InvalidInputException;
import ch.gdevxy.gemumasuta.shared.Language;
import ch.gdevxy.gemumasuta.shared.NotFoundException;
import ch.gdevxy.gemumasuta.shared.StaleVersionException;
import ch.gdevxy.gemumasuta.suggestion.application.Arrival;
import ch.gdevxy.gemumasuta.suggestion.application.Inbox;
import ch.gdevxy.gemumasuta.suggestion.application.Keeping;
import ch.gdevxy.gemumasuta.suggestion.application.Keeping.Kept;
import ch.gdevxy.gemumasuta.suggestion.domain.Contents;
import ch.gdevxy.gemumasuta.suggestion.domain.Contents.SessionHead;
import ch.gdevxy.gemumasuta.suggestion.domain.Kind;
import ch.gdevxy.gemumasuta.suggestion.domain.Named;
import ch.gdevxy.gemumasuta.suggestion.domain.Parcel;
import ch.gdevxy.gemumasuta.suggestion.domain.Suggestion;
import ch.gdevxy.gemumasuta.suggestion.domain.SuggestionId;
import ch.gdevxy.gemumasuta.suggestion.domain.Summary;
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
import java.util.concurrent.Callable;
import java.util.concurrent.ExecutionException;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import java.util.concurrent.atomic.AtomicReference;
import java.util.stream.IntStream;
import org.assertj.core.api.ThrowableAssertAlternative;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.transaction.support.TransactionTemplate;

@SuggestionIntegrationTest
class SuggestionModuleTest {

	private final GmId gm = new GmId(UUID.randomUUID());
	private final GmId stranger = new GmId(UUID.randomUUID());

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
	@Autowired
	private TransactionTemplate transaction;
	@Autowired
	private JdbcClient jdbc;

	private CampaignId story;
	private SessionId session;

	@BeforeEach
	void a_story_with_a_session() {
		story = worlds.create(gm, new NewWorld(GameKeys.SHADOWRUN, null, "Wet Neon", "", "", List.of(), List.of(), List.of()));
		session = scripts.create(gm, new NewSession(story, "Friday", "", "", List.of(), List.of())).id();
	}

	@Test
	void nothing_reaches_the_story_before_it_is_kept() {
		var before = worlds.view(gm, story);

		var person = arrival.person(gm, "Claude", story, personWithSecret("Mira"));
		var scene = arrival.scene(gm, "Claude", session, scenes(scene("The pier", List.of(), List.of())));
		var next = arrival.session(gm, "Claude", story, new Parcel(null, null, null, LONG_NIGHT, null));
		var other = arrival.story(gm, "Claude", GameKeys.SHADOWRUN, null, null, wholeStory());

		assertThat(waiting(gm)).containsExactly(other, next, scene, person);
		assertThat(inbox.read(gm, person.id())).isEqualTo(person);
		assertThat(worlds.view(gm, story)).isEqualTo(before);
		assertThat(worlds.stories(gm)).hasSize(1);
		assertThat(scripts.cards(gm, story)).hasSize(1);
		assertThat(scripts.view(gm, session).scenes()).isEmpty();
	}

	@Test
	void keeping_a_whole_story_adds_its_people_secrets_session_and_scenes() {
		var suggested = arrival.story(gm, "Claude", GameKeys.SHADOWRUN, null, null, wholeStory());

		var kept = keep(suggested);

		var world = worlds.view(gm, kept.campaign());
		assertThat(world.campaign().title()).isEqualTo("Cold Harbour");
		assertThat(world.people()).extracting(PersonView::name).containsExactly("Mira Voss", "Jonas Voss");
		assertThat(world.secrets()).extracting(SecretView::text).containsExactly("The ship is empty.");
		var script = scripts.view(gm, kept.session());
		assertThat(script.title()).isEqualTo("The Long Night");
		assertThat(script.scenes()).extracting(SceneView::name).containsExactly("The pier", "The hold");
		assertThat(script.scenes().getFirst().people()).containsExactly(world.people().getFirst().id());
		assertThat(script.scenes().getFirst().secrets()).containsExactly(world.secrets().getFirst().id());
		assertThat(script.scenes().getLast().fight().foes()).hasSize(1);
		assertThat(waiting(gm)).isEmpty();
	}

	@Test
	void a_new_story_is_kept_in_the_language_it_was_written_in_or_else_the_usual_one() {
		var german = arrival.story(gm, "Claude", GameKeys.SHADOWRUN, Language.GERMAN, Language.FRENCH, wholeStory());
		var usual = arrival.story(gm, "Claude", GameKeys.SHADOWRUN, null, Language.FRENCH, wholeStory());
		var unknown = arrival.story(gm, "Claude", GameKeys.PARANOIA, null, null, new Parcel(COLD_HARBOUR, null, null, null, null));

		assertThat(List.of(inbox.read(gm, german.id()), inbox.read(gm, usual.id()), inbox.read(gm, unknown.id())))
				.extracting(Suggestion::language).containsExactly(Language.GERMAN, Language.FRENCH, null);
		assertThat(List.of(keep(german), keep(usual), keep(unknown))).extracting(kept -> worlds.view(gm, kept.campaign()).campaign().language())
				.containsExactly(Language.GERMAN, Language.FRENCH, null);
	}

	@Test
	void sending_a_story_again_after_the_usual_language_changed_adds_nothing() {
		var first = arrival.story(gm, "Claude", GameKeys.SHADOWRUN, null, Language.FRENCH, wholeStory());

		assertThat(arrival.story(gm, "Claude", GameKeys.SHADOWRUN, null, Language.GERMAN, wholeStory())).isEqualTo(first);
	}

	@Test
	void what_is_meant_for_a_story_follows_its_language() {
		var french = worlds.create(gm, new NewWorld(GameKeys.SHADOWRUN, Language.FRENCH, "Pluie", "", "", List.of(), List.of(), List.of()));
		var person = arrival.person(gm, "Claude", french, onlyPerson("Mira"));

		assertThat(inbox.cards(gm)).singleElement().satisfies(card -> assertThat(card.language()).isEqualTo(Language.FRENCH));
		assertThat(inbox.open(gm, person.id()).language()).isEqualTo(Language.FRENCH);
		assertThat(worlds.view(gm, keep(person).campaign()).campaign().language()).isEqualTo(Language.FRENCH);
	}

	@Test
	void keeping_a_person_adds_the_secret_they_bring() {
		var kept = keep(arrival.person(gm, "Claude", story, personWithSecret("Mira")));

		var world = worlds.view(gm, story);
		assertThat(world.people()).extracting(PersonView::id).containsExactly(kept.person());
		assertThat(world.secrets()).extracting(SecretView::text).containsExactly("Mira owes the harbour master.");
		assertThat(kept).isEqualTo(new Kept(story, null, kept.person(), null));
	}

	@Test
	void keeping_a_scene_puts_it_at_the_end_of_its_session() {
		var kept = keep(arrival.scene(gm, "Claude", session, new Parcel(null, List.of(person("Mira")), null, null, List.of(fight("The hold", "Mira")))));

		var added = scripts.view(gm, session).scenes().getLast();
		assertThat(kept).isEqualTo(new Kept(story, session, null, added.id()));
		assertThat(added.people()).containsExactly(worlds.view(gm, story).people().getFirst().id());
	}

	@Test
	void keeping_a_session_adds_it_to_its_story() {
		var kept = keep(arrival.session(gm, "Claude", story,
				new Parcel(null, List.of(person("Mira")), null, LONG_NIGHT, List.of(scene("The pier", List.of("Mira"), List.of())))));

		assertThat(kept).isEqualTo(new Kept(story, kept.session(), null, null));
		assertThat(scripts.view(gm, kept.session()).campaignId()).isEqualTo(story);
		assertThat(scripts.view(gm, kept.session()).number()).isEqualTo(2);
	}

	@Test
	void a_change_that_does_not_fit_is_refused_before_anything_is_added() {
		var suggested = arrival.session(gm, "Claude", story, new Parcel(null, List.of(person("Mira")), null, LONG_NIGHT,
				List.of(scene("The pier", List.of("Mira"), List.of()), scene("The hold", List.of(), List.of()))));
		var written = suggested.contents();
		var changed = new Contents(null, written.people(), written.secrets(), written.session(),
				List.of(written.scenes().getFirst(), renamed(written.scenes().getLast(), "x".repeat(301))));

		assertThatExceptionOfType(InvalidInputException.class)
				.isThrownBy(() -> keeping.keep(gm, suggested.id(), changed, suggested.version()));

		assertThat(worlds.view(gm, story).people()).isEmpty();
		assertThat(scripts.cards(gm, story)).hasSize(1);
		assertThat(inbox.read(gm, suggested.id())).isEqualTo(suggested);
	}

	@Test
	void keeping_fails_as_a_whole() {
		var suggested = arrival.scene(gm, "Claude", session,
				new Parcel(null, List.of(person("Mira")), null, null, List.of(scene("The pier", List.of("Mira"), List.of()))));
		IntStream.range(0, 100).forEach(i -> scripts.addScene(gm, session, written("Scene " + i)));

		assertThatExceptionOfType(InvalidInputException.class).isThrownBy(() -> keep(suggested)).withMessageContaining("100");

		assertThat(worlds.view(gm, story).people()).isEmpty();
		assertThat(waiting(gm)).containsExactly(suggested);
	}

	@Test
	void keeping_twice_at_the_same_time_adds_once() throws Exception {
		var suggested = arrival.person(gm, "Claude", story, onlyPerson("Mira"));

		var second = whileWaitingFor(() -> keep(suggested), () -> keep(suggested));

		assertThatExceptionOfType(ExecutionException.class).isThrownBy(second::get).withCauseInstanceOf(NotFoundException.class);
		assertThat(worlds.view(gm, story).people()).hasSize(1);
	}

	@Test
	void keeping_what_changed_since_it_was_read_is_refused() {
		var read = arrival.session(gm, "Claude", story, new Parcel(null, null, null, LONG_NIGHT, null));
		var grown = arrival.add(gm, read.id(), scenes(scene("The pier", List.of(), List.of())));

		assertThatExceptionOfType(StaleVersionException.class).isThrownBy(() -> keep(read));

		assertThat(waiting(gm)).containsExactly(grown);
		assertThat(scripts.view(gm, keep(grown).session()).scenes()).hasSize(1);
	}

	@Test
	void what_the_game_master_took_out_is_not_added() {
		var suggested = arrival.story(gm, "Claude", GameKeys.SHADOWRUN, null, null, wholeStory());
		var written = suggested.contents();
		var changed = new Contents(written.story(), written.people().subList(1, 2), List.of(), written.session(), written.scenes());

		var kept = keeping.keep(gm, suggested.id(), changed, suggested.version());

		assertThat(worlds.view(gm, kept.campaign()).people()).extracting(PersonView::name).containsExactly("Jonas Voss");
		assertThat(worlds.view(gm, kept.campaign()).secrets()).isEmpty();
		var pier = scripts.view(gm, kept.session()).scenes().getFirst();
		assertThat(pier.people()).isEmpty();
		assertThat(pier.secrets()).isEmpty();
	}

	@Test
	void a_scene_can_be_kept_after_somebody_in_it_was_removed() {
		var jonas = keep(arrival.person(gm, "Claude", story, onlyPerson("Jonas"))).person();
		var suggested = arrival.scene(gm, "Claude", session, scenes(fight("The hold", jonas.toString())));
		assertThat(inbox.open(gm, suggested.id()).incomplete()).isFalse();

		people.remove(gm, story, jonas);

		assertThat(inbox.open(gm, suggested.id()).incomplete()).isTrue();
		keep(suggested);
		var scene = scripts.view(gm, session).scenes().getFirst();
		assertThat(scene.people()).isEmpty();
		assertThat(scene.fight().foes()).isEmpty();
	}

	@Test
	void the_same_suggestion_sent_again_is_answered_with_the_first() {
		var first = arrival.person(gm, "Claude", story, personWithSecret("Mira"));

		assertThat(arrival.person(gm, "Claude", story, personWithSecret("Mira"))).isEqualTo(first);
		assertThat(waiting(gm)).containsExactly(first);

		keep(first);
		assertThat(arrival.person(gm, "Claude", story, personWithSecret("Mira")).id()).isNotEqualTo(first.id());
	}

	@Test
	void the_same_suggestion_from_two_requests_at_once_waits_once() throws Exception {
		var second = whileWaitingFor(() -> arrival.person(gm, "Claude", story, onlyPerson("Mira")),
				() -> arrival.person(gm, "Claude", story, onlyPerson("Mira")));

		assertThat(waiting(gm)).containsExactly(second.get());
	}

	@Test
	void the_same_addition_sent_again_is_added_once() {
		var suggested = arrival.session(gm, "Claude", story, new Parcel(null, null, null, LONG_NIGHT, null));
		var pier = scenes(scene("The pier", List.of(), List.of()));

		var grown = arrival.add(gm, suggested.id(), pier);

		assertThat(arrival.add(gm, suggested.id(), pier)).isEqualTo(grown);
		assertThat(grown.contents().scenes()).hasSize(1);
		assertThat(arrival.session(gm, "Claude", story, new Parcel(null, null, null, LONG_NIGHT, null))).isEqualTo(grown);
	}

	@Test
	void the_fifty_first_is_refused_until_the_game_master_decides() {
		var first = arrival.person(gm, "Claude", story, onlyPerson("Mira"));
		IntStream.range(1, 50).forEach(i -> arrival.person(gm, "Claude", story, onlyPerson("Guard " + i)));

		assertThatExceptionOfType(InvalidInputException.class)
				.isThrownBy(() -> arrival.person(gm, "Claude", story, onlyPerson("Jonas"))).withMessageContaining("50");
		assertThat(arrival.person(gm, "Claude", story, onlyPerson("Mira"))).isEqualTo(first);

		inbox.discard(gm, first.id());
		arrival.person(gm, "Claude", story, onlyPerson("Jonas"));
		assertThat(waiting(gm)).hasSize(50);
	}

	@Test
	void what_the_game_would_refuse_is_refused_with_what_would_be_right() {
		refused(() -> arrival.person(gm, "Claude", story, new Parcel(null, List.of(person("Mira", Map.of("metatype", "Robot"))), null, null, null)))
				.withMessageContainingAll("Mira Voss", "Metatype", "Human, Elf");
		refused(() -> arrival.scene(gm, "Claude", session, scenes(fight("The hold", new BattleMap(41, 8, Ground.METAL, List.of())))))
				.withMessageContainingAll("The hold", "40");
		refused(() -> arrival.story(gm, "Claude", new GameKey("chess"), null, null, wholeStory())).withMessageContainingAll("chess", "shadowrun-6e");
		assertThat(waiting(gm)).isEmpty();
	}

	@Test
	void somebody_elses_suggestion_is_not_found() {
		var suggested = arrival.session(gm, "Claude", story, new Parcel(null, null, null, LONG_NIGHT, null));

		notFound(() -> inbox.read(stranger, suggested.id()));
		notFound(() -> inbox.open(stranger, suggested.id()));
		notFound(() -> arrival.add(stranger, suggested.id(), scenes(scene("Mine", List.of(), List.of()))));
		notFound(() -> keeping.keep(stranger, suggested.id(), suggested.contents(), suggested.version()));
		notFound(() -> inbox.discard(stranger, suggested.id()));
		notFound(() -> inbox.read(gm, SuggestionId.random()));

		assertThat(waiting(stranger)).isEmpty();
		assertThat(waiting(gm)).containsExactly(suggested);
	}

	@Test
	void suggesting_to_somebody_elses_story_or_session_is_not_found() {
		notFound(() -> arrival.person(stranger, "Claude", story, onlyPerson("Mira")));
		notFound(() -> arrival.session(stranger, "Claude", story, new Parcel(null, null, null, LONG_NIGHT, null)));
		notFound(() -> arrival.scene(stranger, "Claude", session, scenes(scene("Mine", List.of(), List.of()))));

		assertThat(waiting(stranger)).isEmpty();
	}

	@Test
	void somebody_in_another_story_cannot_be_referred_to() {
		var elsewhere = keep(arrival.story(gm, "Claude", GameKeys.SHADOWRUN, null, null, wholeStory())).campaign();
		var mira = worlds.view(gm, elsewhere).people().getFirst().id();

		refused(() -> arrival.scene(gm, "Claude", session, scenes(scene("The pier", List.of(mira.toString()), List.of()))));
	}

	@Test
	void it_goes_with_the_story_or_session_it_was_meant_for() {
		var scene = arrival.scene(gm, "Claude", session, scenes(scene("The pier", List.of(), List.of())));
		var person = arrival.person(gm, "Claude", story, onlyPerson("Mira"));
		var other = arrival.story(gm, "Claude", GameKeys.SHADOWRUN, null, null, wholeStory());

		sessions.remove(gm, session);
		await().untilAsserted(() -> assertThat(waiting(gm)).containsExactly(other, person).doesNotContain(scene));

		campaigns.remove(gm, story);
		await().untilAsserted(() -> assertThat(waiting(gm)).containsExactly(other));
	}

	@Test
	void one_that_arrives_while_its_story_is_removed_goes_too() throws Exception {
		transaction.executeWithoutResult(_ -> {
			arrival.person(gm, "Claude", story, onlyPerson("Mira"));
			inOtherThread(() -> {
				campaigns.remove(gm, story);
				return null;
			});
			untilSomeoneWaitsForALock();
		});

		await().untilAsserted(() -> assertThat(waiting(gm)).isEmpty());
	}

	@Test
	void a_scene_that_arrives_while_its_session_is_removed_goes_too() throws Exception {
		transaction.executeWithoutResult(_ -> {
			arrival.scene(gm, "Claude", session, scenes(scene("The pier", List.of(), List.of())));
			inOtherThread(() -> {
				sessions.remove(gm, session);
				return null;
			});
			untilSomeoneWaitsForALock();
		});

		await().untilAsserted(() -> assertThat(inbox.cards(gm)).isEmpty());
		assertThat(scripts.cards(gm, story)).isEmpty();
	}

	@Test
	void one_that_cannot_be_read_does_not_hide_the_others() {
		var broken = arrival.person(gm, "Claude", story, personWithSecret("Mira"));
		var fine = arrival.person(gm, "Claude", story, onlyPerson("Jonas"));
		jdbc.sql("UPDATE suggestion.waiting SET content = '[]' WHERE id = :id").param("id", broken.id().value()).update();

		assertThat(inbox.cards(gm)).extracting(card -> card.summary().id()).containsExactly(fine.id(), broken.id());

		inbox.discard(gm, broken.id());
		assertThat(waiting(gm)).containsExactly(fine);
	}

	@Test
	void the_list_follows_what_is_added() {
		var suggested = arrival.session(gm, "Claude", story, new Parcel(null, List.of(person("Mira")), null, LONG_NIGHT, null));
		arrival.add(gm, suggested.id(), new Parcel(null, List.of(person("Jonas")), List.of(secret("debt", "He owes money.")), null,
				List.of(scene("The pier", List.of("Mira"), List.of()))));

		assertThat(inbox.cards(gm)).singleElement().satisfies(card -> {
			assertThat(card.story()).isEqualTo("Wet Neon");
			assertThat(card.summary()).isEqualTo(new Summary(suggested.id(), Kind.SESSION, GameKeys.SHADOWRUN, null, story, "The Long Night", "Claude",
					suggested.at(), List.of("Mira", "Jonas", "debt"), 2, 1, 1, 0, List.of()));
		});
	}

	@Test
	void a_scene_for_a_full_session_is_refused_on_arrival() {
		IntStream.range(0, 100).forEach(i -> scripts.addScene(gm, session, written("Scene " + i)));

		refused(() -> arrival.scene(gm, "Claude", session, scenes(scene("The pier", List.of(), List.of())))).withMessageContaining("100");

		assertThat(inbox.cards(gm)).isEmpty();
	}

	@Test
	void more_than_a_story_holds_is_refused_on_arrival() {
		var crowd = IntStream.range(0, 299).mapToObj(i -> somebody("Guard " + i)).toList();
		var secrets = IntStream.range(0, 300).mapToObj(i -> new SecretView(UUID.randomUUID(), "Secret " + i)).toList();
		var full = worlds.create(gm, new NewWorld(GameKeys.SHADOWRUN, null, "Crowded", "", "", List.of(), crowd, secrets));

		refused(() -> arrival.person(gm, "Claude", full, personWithSecret("Mira"))).withMessageContainingAll("Secrets", "300");
		refused(() -> arrival.session(gm, "Claude", full, new Parcel(null, List.of(person("Mira"), person("Jonas")), null, LONG_NIGHT, null)))
				.withMessageContainingAll("People", "300");
		var last = arrival.session(gm, "Claude", full, new Parcel(null, List.of(person("Mira")), null, LONG_NIGHT, null));
		refused(() -> arrival.add(gm, last.id(), onlyPerson("Jonas"))).withMessageContainingAll("People", "300");

		assertThat(waiting(gm)).containsExactly(last);
	}

	@Test
	void a_story_too_many_is_refused_on_arrival() {
		var waiting = arrival.story(gm, "Claude", GameKeys.SHADOWRUN, null, null, wholeStory());
		IntStream.range(1, 200).forEach(i -> worlds.create(gm, new NewWorld(GameKeys.SHADOWRUN, null, "Story " + i, "", "", List.of(), List.of(), List.of())));

		refused(() -> arrival.story(gm, "Claude", GameKeys.PARANOIA, null, null, new Parcel(COLD_HARBOUR, null, null, null, null))).withMessageContaining("200");
		refused(() -> arrival.add(gm, waiting.id(), onlyPerson("Olga"))).withMessageContaining("200");
		refused(() -> keep(waiting)).withMessageContaining("200");

		assertThat(waiting(gm)).containsExactly(waiting);
		arrival.person(gm, "Claude", story, onlyPerson("Olga"));
	}

	@Test
	void what_waits_together_has_a_most_until_the_game_master_decides() {
		IntStream.range(0, 10).forEach(i -> arrival.session(gm, "Claude", story, longSession("Night " + i, 34)));
		var last = arrival.session(gm, "Claude", story, longSession("The last night", 11));
		var more = new Parcel(null, null, longSecrets("More", 3), null, null);

		refused(() -> arrival.session(gm, "Claude", story, longSession("One more night", 34))).withMessageContainingAll("together", "1750000");
		refused(() -> arrival.add(gm, last.id(), more)).withMessageContainingAll("together", "1750000");

		inbox.discard(gm, inbox.cards(gm).getLast().summary().id());
		assertThat(arrival.add(gm, last.id(), more).contents().secrets()).hasSize(14);
	}

	private List<Suggestion> waiting(GmId who) {
		return inbox.cards(who).stream().map(card -> inbox.read(who, card.summary().id())).toList();
	}

	private static Parcel longSession(String title, int secrets) {
		return new Parcel(null, null, longSecrets("Secret", secrets), new SessionHead(title, "", "", List.of()), null);
	}

	private static List<Named<String>> longSecrets(String name, int count) {
		return IntStream.range(0, count).mapToObj(i -> secret(name + " " + i, "x".repeat(4_850))).toList();
	}

	private Kept keep(Suggestion suggestion) {
		return keeping.keep(gm, suggestion.id(), suggestion.contents(), suggestion.version());
	}

	private <T> Future<T> whileWaitingFor(Callable<T> first, Callable<T> second) {
		var other = new AtomicReference<Future<T>>();
		transaction.executeWithoutResult(_ -> {
			try {
				first.call();
			} catch (Exception e) {
				throw new IllegalStateException(e);
			}
			other.set(inOtherThread(second));
			untilSomeoneWaitsForALock();
		});
		return other.get();
	}

	private static <T> Future<T> inOtherThread(Callable<T> task) {
		var pool = Executors.newVirtualThreadPerTaskExecutor();
		var result = pool.submit(task);
		pool.shutdown();
		return result;
	}

	private void untilSomeoneWaitsForALock() {
		await().until(() -> jdbc.sql("SELECT count(*) FROM pg_locks WHERE NOT granted").query(Integer.class).single() > 0);
	}

	private static NewPerson somebody(String name) {
		return new NewPerson(UUID.randomUUID(), name, "", false, "", "", "", "", "", List.of(), List.of(), "", Map.of(), List.of(), List.of(), "");
	}

	private static NewScene written(String name) {
		return new NewScene(name, "", Mood.STREET, null, List.of(), List.of(), List.of(), List.of(), List.of(), List.of(), null);
	}

	private static NewScene renamed(NewScene scene, String name) {
		return new NewScene(name, scene.place(), scene.mood(), scene.atmosphere(), scene.readAloud(), scene.lookCloser(), scene.notes(), scene.people(),
				scene.secrets(), scene.moments(), scene.fight());
	}

	private static ThrowableAssertAlternative<InvalidInputException> refused(Runnable attempt) {
		return assertThatExceptionOfType(InvalidInputException.class).isThrownBy(attempt::run);
	}

	private static void notFound(Runnable attempt) {
		assertThatExceptionOfType(NotFoundException.class).isThrownBy(attempt::run);
	}
}
