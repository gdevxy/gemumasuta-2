package ch.gdevxy.gemumasuta.world;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatExceptionOfType;

import ch.gdevxy.gemumasuta.ruleset.GameKey;
import ch.gdevxy.gemumasuta.shared.GmId;
import ch.gdevxy.gemumasuta.shared.InvalidInputException;
import ch.gdevxy.gemumasuta.shared.NotFoundException;
import ch.gdevxy.gemumasuta.world.WorldView.Attack;
import ch.gdevxy.gemumasuta.world.WorldView.Line;
import ch.gdevxy.gemumasuta.world.WorldView.Origin;
import ch.gdevxy.gemumasuta.world.WorldView.PersonView;
import ch.gdevxy.gemumasuta.world.WorldView.SecretView;
import ch.gdevxy.gemumasuta.world.WorldView.Skill;
import ch.gdevxy.gemumasuta.world.Worlds.NewPerson;
import ch.gdevxy.gemumasuta.world.Worlds.NewWorld;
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
		assertThat(world.people().getFirst()).usingRecursiveComparison().ignoringFields("portraitId", "version").isEqualTo(marta);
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
		return new NewWorld(GameKey.SHADOWRUN, "Wet Neon", "A quiet job", "Tired", List.of("Ana", "Bo"), people, secrets);
	}

	private static NewPerson person(UUID id, Map<String, String> sheet) {
		return new NewPerson(id, "Marta", "Bartender", true, "Sleep", "Her brother", "Grey coat", "Low", "You again.",
				List.of(new Line("The job", "Ask somebody else.", "Not looking up")),
				List.of(new Line("Threats", "Put it away.", "Kindly")), "That she knew", sheet,
				List.of(new Skill("Athletics", "9, 11 when climbing")), List.of(new Attack("Bottle", "3 stun")), "Keys");
	}
}
