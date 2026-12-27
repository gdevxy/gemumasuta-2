package ch.gdevxy.gemumasuta.play.domain;

import static ch.gdevxy.gemumasuta.play.domain.Stage.BOOTH;
import static ch.gdevxy.gemumasuta.play.domain.Stage.DOCK;
import static ch.gdevxy.gemumasuta.play.domain.Stage.EMPTY_VAN;
import static ch.gdevxy.gemumasuta.play.domain.Stage.TRAITOR;
import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatExceptionOfType;

import ch.gdevxy.gemumasuta.ruleset.GameSystem.TurnOrder;
import ch.gdevxy.gemumasuta.script.SessionView.FightView;
import ch.gdevxy.gemumasuta.shared.GmId;
import ch.gdevxy.gemumasuta.shared.InvalidInputException;
import ch.gdevxy.gemumasuta.shared.NotFoundException;
import java.util.Collections;
import java.util.List;
import java.util.Set;
import java.util.UUID;
import org.junit.jupiter.api.Test;

class EveningTest {

	private final Story story = Stage.story("Ana");
	private final Evening evening = Evening.begin(new GmId(UUID.randomUUID()), story.session().campaignId(), story.session().id());

	@Test
	void coming_to_a_place_is_told_once() {
		evening.enter(story.scene(BOOTH));
		evening.enter(story.scene(DOCK));
		evening.enter(story.scene(BOOTH));

		assertThat(evening.currentScene()).isEqualTo(BOOTH);
		assertThat(evening.visited()).containsExactly(BOOTH, DOCK);
		assertThat(log()).containsExactly("They came to The booth.", "They came to The dock.");
	}

	@Test
	void places_and_fights_without_a_name_are_still_told_in_whole_sentences() {
		var nameless = Stage.scene(UUID.randomUUID(), "", new FightView("", "", "", "", List.of(), Stage.MAP, List.of(), List.of()));
		var battle = new Muster(Stage.game(TurnOrder.INITIATIVE), _ -> Stage.PROFILE, _ -> 1).begin(evening, story.scene(DOCK), story);

		evening.enter(nameless);
		evening.fight(battle, nameless);

		assertThat(log()).containsExactly("They came to a place without a name.", "A fight broke out.");
	}

	@Test
	void reading_stays_within_the_scene() {
		evening.readUpTo(story.scene(BOOTH), 3);
		assertThat(evening.readUpTo()).containsEntry(BOOTH, 3);

		refused(() -> evening.readUpTo(story.scene(BOOTH), 4));
		refused(() -> evening.readUpTo(story.scene(BOOTH), -1));
	}

	@Test
	void the_clock_stays_within_the_timeline() {
		evening.moveClockTo(1, story);
		assertThat(evening.hour()).isEqualTo(1);

		refused(() -> evening.moveClockTo(2, story));
		refused(() -> evening.moveClockTo(-1, story));
	}

	@Test
	void a_learned_secret_is_told_once_and_can_be_taken_back() {
		evening.learn(EMPTY_VAN, story, Set.of());
		evening.learn(EMPTY_VAN, story, Set.of());
		evening.learn(TRAITOR, story, Set.of());
		assertThat(log()).containsExactly("They learned: The van is empty.", "They learned: Mr. Johnson lies!");

		evening.unlearn(EMPTY_VAN);
		evening.unlearn(EMPTY_VAN);

		assertThat(evening.learned()).containsExactly(TRAITOR);
		assertThat(log()).containsExactly("They learned: Mr. Johnson lies!");
	}

	@Test
	void taking_a_secret_back_leaves_an_equal_note_alone() {
		evening.note("They learned: The van is empty.");
		evening.learn(EMPTY_VAN, story, Set.of());

		evening.unlearn(EMPTY_VAN);

		assertThat(log()).containsExactly("They learned: The van is empty.");
	}

	@Test
	void a_secret_known_from_an_earlier_session_is_no_news() {
		evening.learn(EMPTY_VAN, story, Set.of(EMPTY_VAN));

		assertThat(evening.learned()).isEmpty();
		assertThat(log()).isEmpty();
	}

	@Test
	void an_unknown_secret_cannot_be_learned() {
		assertThatExceptionOfType(NotFoundException.class).isThrownBy(() -> evening.learn(UUID.randomUUID(), story, Set.of()));
	}

	@Test
	void a_kept_improvisation_is_told_and_remembered_once() {
		var cue = improvise("They search the locker", "It opens.", "The locker holds a notebook");

		assertThat(evening.keep(cue)).contains("The locker holds a notebook");
		assertThat(evening.keep(cue)).isEmpty();

		assertThat(evening.cues()).singleElement().matches(Cue::kept);
		assertThat(log()).containsExactly("They search the locker. The locker holds a notebook.");
	}

	@Test
	void without_a_note_the_text_is_told_and_nothing_is_remembered() {
		var cue = improvise("", "A dog barks.", " ");

		assertThat(evening.keep(cue)).isEmpty();
		assertThat(log()).containsExactly("A dog barks.");
	}

	@Test
	void a_moment_is_told_in_its_own_words() {
		assertThat(evening.keep(improvise(" ", "A dog barks.", "There is a dog"))).contains("There is a dog");

		assertThat(log()).containsExactly("A dog barks.");
	}

	@Test
	void a_discarded_improvisation_never_happened() {
		var cue = improvise("They wait", "Nothing moves.", "");

		evening.discard(cue);
		evening.discard(cue);

		assertThat(evening.cues()).isEmpty();
		assertThat(log()).isEmpty();
		assertThatExceptionOfType(NotFoundException.class).isThrownBy(() -> evening.keep(cue));
	}

	@Test
	void what_they_took_is_told_once() {
		evening.improvise(story.scene(BOOTH), Improvisation.written("They search him", "His pockets are full.", List.of(), "",
				List.of(Find.written("Brass key", "", "It is warm.", null), Find.written("Coins", "12", "", null))));
		var cue = evening.cues().getLast();
		var key = cue.words().finds().getFirst().id();
		var coins = cue.words().finds().getLast().id();

		evening.keepFind(cue.id(), coins);
		evening.keepFind(cue.id(), coins);
		evening.keepFind(cue.id(), key);

		assertThat(log()).containsExactly("They took: Coins (12).", "They took: Brass key.");
		assertThat(evening.cues().getLast().words().finds()).allMatch(Find::kept);
		assertThat(evening.cues().getLast().kept()).isFalse();
		assertThatExceptionOfType(NotFoundException.class).isThrownBy(() -> evening.keepFind(cue.id(), UUID.randomUUID()));
	}

	@Test
	void things_to_be_taken_have_a_name_and_are_few() {
		var find = Find.written("Coin", "", "", null);

		refused(() -> Find.written(" ", "1", "", null));
		refused(() -> Find.written("Coin", "", "x".repeat(1_001), null));
		refused(() -> Improvisation.written("", "", List.of(), "", Collections.nCopies(9, find)));
		assertThat(Improvisation.written("", "", List.of(), "", List.of(find)).finds()).containsExactly(find);
	}

	@Test
	void own_notes_are_kept_as_typed() {
		evening.note("  Ana owes Bob 50 nuyen ");

		assertThat(log()).containsExactly("Ana owes Bob 50 nuyen");
		refused(() -> evening.note(" "));
		refused(() -> evening.note("x".repeat(3_001)));
	}

	@Test
	void a_fight_is_told_from_start_to_end() {
		var scene = story.scene(DOCK);
		var battle = new Muster(Stage.game(TurnOrder.INITIATIVE), _ -> Stage.PROFILE, _ -> 1)
				.begin(evening, scene, story);

		evening.fight(battle, scene);
		assertThat(evening.battle()).isEqualTo(battle.id());
		evening.endFight("They run");

		assertThat(evening.battle()).isNull();
		assertThat(log()).containsExactly("A fight broke out: Ambush at the dock.", "How the fight ended: They run.");
	}

	private UUID improvise(String prompt, String read, String note) {
		evening.improvise(story.scene(BOOTH), Improvisation.written(prompt, read, List.of(), note, List.of()));
		return evening.cues().getLast().id();
	}

	private List<String> log() {
		return evening.log().stream().map(LogEntry::text).toList();
	}

	private static void refused(Runnable command) {
		assertThatExceptionOfType(InvalidInputException.class).isThrownBy(command::run);
	}
}
