package ch.gdevxy.gemumasuta.world;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatExceptionOfType;

import ch.gdevxy.gemumasuta.ruleset.GameKeys;
import ch.gdevxy.gemumasuta.shared.GmId;
import ch.gdevxy.gemumasuta.shared.InvalidInputException;
import ch.gdevxy.gemumasuta.shared.NotFoundException;
import ch.gdevxy.gemumasuta.shared.StaleVersionException;
import ch.gdevxy.gemumasuta.world.WorldView.Attack;
import ch.gdevxy.gemumasuta.world.WorldView.CampaignView;
import ch.gdevxy.gemumasuta.world.WorldView.Line;
import ch.gdevxy.gemumasuta.world.WorldView.Origin;
import ch.gdevxy.gemumasuta.world.WorldView.PersonView;
import ch.gdevxy.gemumasuta.world.WorldView.PlayerView;
import ch.gdevxy.gemumasuta.world.WorldView.SecretView;
import ch.gdevxy.gemumasuta.world.WorldView.Skill;
import ch.gdevxy.gemumasuta.world.Worlds.NewPerson;
import ch.gdevxy.gemumasuta.world.Worlds.NewWorld;
import ch.gdevxy.gemumasuta.world.Worlds.StoryCard;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.CompletableFuture;
import java.util.stream.IntStream;
import java.util.stream.Stream;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;

@WorldIntegrationTest
class WorldsTest {

	private final GmId gm = new GmId(UUID.randomUUID());
	private final GmId stranger = new GmId(UUID.randomUUID());

	@Autowired
	private Worlds worlds;

	@Test
	void a_new_world_is_kept_as_it_was_given() {
		var marta = person(UUID.randomUUID(), Map.of("body", "4", "metatype", "Ork"));
		var guard = person(UUID.randomUUID(), Map.of());
		var secret = new SecretView(UUID.randomUUID(), "The well is dry.");

		var world = worlds.view(gm, worlds.create(gm, world(List.of(marta, guard), List.of(secret))));

		assertThat(world.campaign().title()).isEqualTo("Wet Neon");
		assertThat(world.campaign().players()).containsExactly("Ana", "Bo");
		assertThat(world.people()).extracting(PersonView::id).containsExactly(marta.id(), guard.id());
		assertThat(world.people().getFirst()).usingRecursiveComparison().ignoringFields("portraitId", "source", "version").isEqualTo(marta);
		assertThat(world.secrets()).containsExactly(secret);
		assertThat(world.facts()).isEmpty();
	}

	@Test
	void an_id_in_use_is_refused_and_leaves_the_other_world_alone() {
		var person = person(UUID.randomUUID(), Map.of());
		var secret = new SecretView(UUID.randomUUID(), "The well is dry.");
		var original = worlds.create(gm, world(List.of(person), List.of(secret)));
		var before = worlds.view(gm, original);

		assertThatExceptionOfType(InvalidInputException.class)
				.isThrownBy(() -> worlds.create(stranger, world(List.of(person), List.of())));
		assertThatExceptionOfType(InvalidInputException.class)
				.isThrownBy(() -> worlds.create(stranger, world(List.of(), List.of(secret))));

		assertThat(worlds.view(gm, original)).isEqualTo(before);
	}

	@Test
	void a_sheet_the_game_does_not_know_is_refused() {
		assertThatExceptionOfType(InvalidInputException.class).isThrownBy(
				() -> worlds.create(gm, world(List.of(person(UUID.randomUUID(), Map.of("sanity", "5"))), List.of())))
				.withMessageContaining("sanity");
	}

	@Test
	void the_same_fact_is_remembered_once_even_when_told_at_the_same_time() {
		var campaign = worlds.create(gm, world(List.of(), List.of()));

		CompletableFuture.allOf(IntStream.range(0, 8)
				.mapToObj(_ -> CompletableFuture.runAsync(
						() -> worlds.remember(gm, campaign, "The bar burned down.", Origin.INVENTED)))
				.toArray(CompletableFuture[]::new)).join();

		assertThat(worlds.view(gm, campaign).facts()).singleElement().satisfies(fact -> {
			assertThat(fact.text()).isEqualTo("The bar burned down.");
			assertThat(fact.origin()).isEqualTo(Origin.INVENTED);
		});
	}

	@Test
	void a_portrait_can_be_given_and_taken_away() {
		var person = person(UUID.randomUUID(), Map.of());
		var campaign = worlds.create(gm, world(List.of(person), List.of()));
		var picture = UUID.randomUUID();

		assertThat(worlds.givePortrait(gm, campaign, person.id(), picture)).isEmpty();
		assertThat(worlds.view(gm, campaign).people().getFirst()).satisfies(painted -> {
			assertThat(painted.portraitId()).isEqualTo(picture);
			assertThat(painted.version()).isEqualTo(1);
		});

		assertThat(worlds.givePortrait(gm, campaign, person.id(), null)).contains(picture);
		assertThat(worlds.view(gm, campaign).people().getFirst()).satisfies(bare -> {
			assertThat(bare.portraitId()).isNull();
			assertThat(bare.version()).isEqualTo(2);
		});
	}

	@Test
	void a_portrait_for_a_player_disturbs_nobody_who_edits_the_campaign() {
		var campaign = worlds.create(gm, world(List.of(), List.of()));
		var read = worlds.view(gm, campaign).campaign();
		var ana = read.party().getFirst();
		var picture = UUID.randomUUID();

		assertThat(worlds.givePlayerPortrait(gm, campaign, ana.id(), picture)).isEmpty();

		var saved = worlds.revise(gm, campaign, "Dry Neon", "", "", read.version());
		assertThat(saved.party()).containsExactly(new PlayerView(ana.id(), ana.name(), picture), read.party().getLast());
		assertThat(worlds.givePlayerPortrait(gm, campaign, ana.id(), null)).contains(picture);
		assertThat(worlds.view(gm, campaign).campaign().party()).isEqualTo(read.party());
		assertNotFound(() -> worlds.givePlayerPortrait(stranger, campaign, ana.id(), picture));
		assertNotFound(() -> worlds.givePlayerPortrait(gm, campaign, UUID.randomUUID(), picture));
	}

	@Test
	void portraits_given_at_the_same_time_replace_each_other_one_by_one() {
		var person = person(UUID.randomUUID(), Map.of());
		var campaign = worlds.create(gm, world(List.of(person), List.of()));
		var pictures = Stream.generate(UUID::randomUUID).limit(8).toList();

		var replaced = pictures.stream()
				.map(picture -> CompletableFuture.supplyAsync(() -> worlds.givePortrait(gm, campaign, person.id(), picture)))
				.toList().stream()
				.flatMap(given -> given.join().stream())
				.toList();

		var kept = worlds.view(gm, campaign).people().getFirst().portraitId();
		assertThat(replaced).doesNotContain(kept).hasSize(7).doesNotHaveDuplicates();
		assertThat(pictures).containsAll(replaced).contains(kept);
	}

	@Test
	void stories_are_listed_for_their_owner_only() {
		var writer = new GmId(UUID.randomUUID());
		var first = worlds.create(writer, world(List.of(), List.of()));
		var second = worlds.create(writer, world(List.of(), List.of()));

		assertThat(worlds.stories(writer)).containsExactly(
				new StoryCard(second, GameKeys.SHADOWRUN, null, "Wet Neon", "A quiet job"),
				new StoryCard(first, GameKeys.SHADOWRUN, null, "Wet Neon", "A quiet job"));
		assertThat(worlds.stories(new GmId(UUID.randomUUID()))).isEmpty();
	}

	@Test
	void a_person_and_a_secret_are_added_under_the_id_they_were_given() {
		var campaign = worlds.create(gm, world(List.of(), List.of()));
		var marta = person(UUID.randomUUID(), Map.of("body", "4"));
		var secret = new SecretView(UUID.randomUUID(), "The well is dry.");

		assertThat(worlds.add(gm, campaign, marta)).usingRecursiveComparison().ignoringFields("portraitId", "source", "version").isEqualTo(marta);
		assertThat(worlds.add(gm, campaign, secret)).isEqualTo(secret);

		var world = worlds.view(gm, campaign);
		assertThat(world.people()).extracting(PersonView::id).containsExactly(marta.id());
		assertThat(world.secrets()).containsExactly(secret);
	}

	@Test
	void a_revision_changes_what_it_is_given_and_refuses_an_old_version() {
		var marta = person(UUID.randomUUID(), Map.of());
		var secret = new SecretView(UUID.randomUUID(), "The well is dry.");
		var campaign = worlds.create(gm, world(List.of(marta), List.of(secret)));
		var portrait = UUID.randomUUID();
		worlds.givePortrait(gm, campaign, marta.id(), portrait);
		var read = worlds.view(gm, campaign);
		var version = read.people().getFirst().version();

		worlds.revise(gm, campaign, "Dry Neon", "A loud job", "Awake", read.campaign().version());
		worlds.revise(gm, campaign, person(marta.id(), Map.of("body", "6")), version);
		worlds.revise(gm, campaign, new SecretView(secret.id(), "The well is deep."));

		var revised = worlds.view(gm, campaign);
		assertThat(revised.campaign()).isEqualTo(new CampaignView(campaign, GameKeys.SHADOWRUN, read.campaign().language(), "Dry Neon", "A loud job", "Awake",
				read.campaign().party(), read.campaign().version() + 1));
		assertThat(revised.people()).singleElement().satisfies(person -> {
			assertThat(person.sheet()).isEqualTo(Map.of("body", "6"));
			assertThat(person.portraitId()).isEqualTo(portrait);
		});
		assertThat(revised.secrets()).containsExactly(new SecretView(secret.id(), "The well is deep."));
		assertThatExceptionOfType(StaleVersionException.class)
				.isThrownBy(() -> worlds.revise(gm, campaign, "Mine", "", "", read.campaign().version()));
		assertThatExceptionOfType(StaleVersionException.class).isThrownBy(() -> worlds.revise(gm, campaign, marta, version));
		assertNotFound(() -> worlds.revise(stranger, campaign, "Mine", "", "", 1));
		assertNotFound(() -> worlds.revise(stranger, campaign, marta, version + 1));
		assertNotFound(() -> worlds.revise(stranger, campaign, secret));
	}

	@Test
	void adding_to_somebody_elses_story_is_not_found() {
		var campaign = worlds.create(gm, world(List.of(), List.of()));

		assertNotFound(() -> worlds.add(stranger, campaign, person(UUID.randomUUID(), Map.of())));
		assertNotFound(() -> worlds.add(stranger, campaign, new SecretView(UUID.randomUUID(), "Mine now.")));

		assertThat(worlds.view(gm, campaign).people()).isEmpty();
		assertThat(worlds.view(gm, campaign).secrets()).isEmpty();
	}

	@Test
	void a_person_who_would_be_refused_is_refused_by_the_check() {
		assertThatExceptionOfType(InvalidInputException.class)
				.isThrownBy(() -> worlds.check(GameKeys.SHADOWRUN, person(UUID.randomUUID(), Map.of("sanity", "5"))))
				.withMessageContaining("sanity");
		assertThatExceptionOfType(InvalidInputException.class)
				.isThrownBy(() -> worlds.check(GameKeys.SHADOWRUN, person(null, Map.of())));
		assertThatExceptionOfType(InvalidInputException.class)
				.isThrownBy(() -> worlds.check(new SecretView(UUID.randomUUID(), " ")));
		assertThatExceptionOfType(InvalidInputException.class)
				.isThrownBy(() -> worlds.check(new NewWorld(GameKeys.SHADOWRUN, null, " ", "", "", List.of(), List.of(), List.of())))
				.withMessageContaining("title");
	}

	@Test
	void the_check_answers_what_would_be_kept() {
		var bare = new NewPerson(UUID.randomUUID(), " Marta ", null, false, null, null, null, null, null, null, null, null,
				Map.of("metatype", "ork"), null, null, null);

		var tidy = worlds.check(GameKeys.SHADOWRUN, bare);

		assertThat(tidy).hasNoNullFieldsOrProperties();
		assertThat(tidy.name()).isEqualTo("Marta");
		assertThat(tidy.sheet()).containsEntry("metatype", "Ork");
	}

	@Test
	void another_gm_finds_nothing() {
		var person = person(UUID.randomUUID(), Map.of());
		var campaign = worlds.create(gm, world(List.of(person), List.of()));
		var elsewhere = worlds.create(gm, world(List.of(), List.of()));

		assertNotFound(() -> worlds.view(stranger, campaign));
		assertNotFound(() -> worlds.remember(stranger, campaign, "Mine now.", Origin.INVENTED));
		assertNotFound(() -> worlds.givePortrait(stranger, campaign, person.id(), UUID.randomUUID()));
		assertNotFound(() -> worlds.givePortrait(gm, elsewhere, person.id(), UUID.randomUUID()));
		assertNotFound(() -> worlds.givePortrait(gm, campaign, UUID.randomUUID(), UUID.randomUUID()));
	}

	private static void assertNotFound(Runnable attempt) {
		assertThatExceptionOfType(NotFoundException.class).isThrownBy(attempt::run);
	}

	private static NewWorld world(List<NewPerson> people, List<SecretView> secrets) {
		return new NewWorld(GameKeys.SHADOWRUN, null, "Wet Neon", "A quiet job", "Tired", List.of("Ana", "Bo"), people, secrets);
	}

	private static NewPerson person(UUID id, Map<String, String> sheet) {
		return new NewPerson(id, "Marta", "Bartender", true, "Sleep", "Her brother", "Grey coat", "Low", "You again.",
				List.of(new Line("The job", "Ask somebody else.", "Not looking up")),
				List.of(new Line("Threats", "Put it away.", "Kindly")), "That she knew", sheet,
				List.of(new Skill("Athletics", "9, 11 when climbing")), List.of(new Attack("Bottle", "3 stun")), "Keys");
	}
}
