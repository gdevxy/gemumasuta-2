package ch.gdevxy.gemumasuta.world.domain;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatExceptionOfType;

import ch.gdevxy.gemumasuta.shared.InvalidInputException;
import ch.gdevxy.gemumasuta.world.domain.Party.Entry;
import java.util.Collections;
import java.util.List;
import java.util.UUID;
import java.util.stream.IntStream;
import org.junit.jupiter.api.Test;

class PartyTest {

	private final Player ana = player("Ana");
	private final Player bo = player("Bo");
	private final Player cy = player("Cy");
	private final Party party = new Party(List.of(ana, bo, cy));

	@Test
	void a_new_campaign_has_somebody_for_every_name() {
		var begun = Party.called(List.of(" Ana ", " ", "Bo"));

		assertThat(begun.names()).containsExactly("Ana", "Bo");
		assertThat(begun.players()).extracting(Player::id).doesNotContainNull().doesNotHaveDuplicates();
		assertThat(begun.players()).extracting(Player::portrait).containsOnlyNulls();
	}

	@Test
	void whoever_is_known_keeps_their_portrait_wherever_they_stand_and_whatever_they_are_called() {
		var revised = party.revised(List.of(new Entry(cy.id(), "Cy"), new Entry(ana.id(), " Anna ")));

		assertThat(revised.players()).containsExactly(cy, new Player(ana.id(), "Anna", ana.portrait()));
		assertThat(party.missingIn(revised)).containsExactly(bo);
	}

	@Test
	void somebody_new_keeps_the_id_they_were_given_or_gets_one() {
		var given = UUID.randomUUID();

		var revised = new Party(List.of()).revised(List.of(new Entry(given, "Di"), new Entry(null, "Ed")));

		assertThat(revised.names()).containsExactly("Di", "Ed");
		assertThat(revised.players().getFirst()).isEqualTo(new Player(given, "Di", null));
		assertThat(revised.players().getLast().id()).isNotNull();
	}

	@Test
	void a_player_without_a_name_is_still_one_as_long_as_they_are_listed() {
		var revised = party.revised(List.of(new Entry(ana.id(), " "), new Entry(UUID.randomUUID(), null)));

		assertThat(revised.players()).hasSize(2).first().isEqualTo(new Player(ana.id(), "", ana.portrait()));
		assertThat(revised.names()).isEmpty();
		assertThat(party.revised(List.of()).players()).isEmpty();
	}

	@Test
	void nobody_is_listed_twice_and_twenty_are_the_most() {
		assertRefused(() -> party.revised(List.of(new Entry(ana.id(), "Ana"), new Entry(ana.id(), "Ana again"))));
		assertRefused(() -> party.revised(Collections.singletonList(null)));
		assertRefused(() -> party.revised(IntStream.range(0, 21).mapToObj(number -> new Entry(null, "Ana " + number)).toList()));
		assertRefused(() -> party.renamed(Collections.nCopies(21, "Ana")));
		assertRefused(() -> party.renamed(List.of("x".repeat(201))));
	}

	@Test
	void the_same_name_is_the_same_player() {
		assertThat(party.renamed(List.of("Cy", "Ana", "Bo")).players()).containsExactly(cy, ana, bo);
		assertThat(party.renamed(List.of("Bo", "Cy")).players()).containsExactly(bo, cy);
	}

	@Test
	void players_of_the_same_name_are_told_apart_by_their_order() {
		var twin = player("Ana");
		var twins = new Party(List.of(ana, bo, twin));

		assertThat(twins.renamed(List.of("Ana", "Ana", "Bo")).players()).containsExactly(ana, twin, bo);
	}

	@Test
	void a_new_name_on_the_place_of_an_old_one_is_the_same_player() {
		assertThat(party.renamed(List.of("Ana", "Bob", "Cy")).players()).containsExactly(ana, new Player(bo.id(), "Bob", bo.portrait()), cy);
	}

	@Test
	void somebody_added_gets_nobody_elses_portrait() {
		var renamed = party.renamed(List.of("Bo", "Cy", "Di"));

		assertThat(renamed.names()).containsExactly("Bo", "Cy", "Di");
		assertThat(renamed.players().getLast().portrait()).isNull();
		assertThat(renamed.players().getLast().id()).isNotIn(ana.id(), bo.id(), cy.id());
	}

	@Test
	void a_name_that_is_being_written_again_loses_no_portrait() {
		var emptied = party.renamed(List.of("", "Bo", "Cy"));

		assertThat(emptied.names()).containsExactly("Bo", "Cy");
		assertThat(emptied.renamed(List.of("Anna", "Bo", "Cy")).players().getFirst()).isEqualTo(new Player(ana.id(), "Anna", ana.portrait()));
	}

	@Test
	void nobody_can_leave_out_a_player_whose_name_they_never_saw() {
		var nameless = player("");

		assertThat(new Party(List.of(ana, nameless, bo)).renamed(List.of("Ana", "Bo")).players()).containsExactly(ana, bo, nameless);
	}

	@Test
	void a_line_that_was_left_empty_is_nobody() {
		assertThat(party.renamed(List.of("Ana", "Bo", "Cy", "")).players()).containsExactly(ana, bo, cy);
	}

	@Test
	void names_changed_beside_untouched_entries_are_heard() {
		var untouched = entriesOf(party);

		assertThat(party.written(untouched, List.of("Ana", "Bob", "Cy", "Di")).names()).containsExactly("Ana", "Bob", "Cy", "Di");
		assertThat(party.written(untouched, List.of("Ana", "Cy")).players()).containsExactly(ana, cy);
		assertThat(party.written(untouched, List.of("Ana", " Bo ", "Cy", "")).players()).containsExactly(ana, bo, cy);
	}

	@Test
	void changed_entries_decide_whatever_the_names_say() {
		var entries = List.of(new Party.Entry(bo.id(), "Bob"));

		assertThat(party.written(entries, List.of("Ana", "Bo", "Cy")).names()).containsExactly("Bob");
		assertThat(party.written(entries, null).names()).containsExactly("Bob");
	}

	@Test
	void saying_nothing_changes_nobody() {
		assertThat(party.written(null, null)).isEqualTo(party);
		assertThat(party.written(null, List.of("Bo")).players()).containsExactly(bo);
		assertThat(party.written(entriesOf(party), null)).isEqualTo(party);
	}

	private static List<Party.Entry> entriesOf(Party party) {
		return party.players().stream().map(player -> new Party.Entry(player.id(), player.name())).toList();
	}

	private static Player player(String name) {
		return new Player(UUID.randomUUID(), name, UUID.randomUUID());
	}

	private static void assertRefused(Runnable revision) {
		assertThatExceptionOfType(InvalidInputException.class).isThrownBy(revision::run);
	}
}
