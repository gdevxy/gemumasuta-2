package ch.gdevxy.gemumasuta.assistant.domain.repair;

import static ch.gdevxy.gemumasuta.assistant.Passages.excerpts;
import static ch.gdevxy.gemumasuta.assistant.Passages.page;
import static ch.gdevxy.gemumasuta.assistant.Passages.passage;
import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import ch.gdevxy.gemumasuta.assistant.BerthNine;
import ch.gdevxy.gemumasuta.assistant.Games;
import ch.gdevxy.gemumasuta.assistant.Written;
import ch.gdevxy.gemumasuta.assistant.domain.Drafts.PersonDraft;
import ch.gdevxy.gemumasuta.assistant.domain.Drafts.TrackDraft;
import ch.gdevxy.gemumasuta.assistant.domain.Excerpts;
import ch.gdevxy.gemumasuta.assistant.domain.SecretChances;
import ch.gdevxy.gemumasuta.assistant.domain.SessionPlan.ScenePlan;
import ch.gdevxy.gemumasuta.assistant.domain.WriterUnavailableException;
import ch.gdevxy.gemumasuta.assistant.domain.answer.Answers;
import ch.gdevxy.gemumasuta.play.EveningView.Find;
import ch.gdevxy.gemumasuta.script.Atmosphere;
import ch.gdevxy.gemumasuta.script.DayTime;
import ch.gdevxy.gemumasuta.script.Detail;
import ch.gdevxy.gemumasuta.script.Mood;
import ch.gdevxy.gemumasuta.script.Scripts.NewScene;
import ch.gdevxy.gemumasuta.script.Season;
import ch.gdevxy.gemumasuta.script.SessionView.FightView;
import ch.gdevxy.gemumasuta.script.Spot;
import ch.gdevxy.gemumasuta.script.Weather;
import ch.gdevxy.gemumasuta.shared.InvalidInputException;
import ch.gdevxy.gemumasuta.world.Track.During;
import ch.gdevxy.gemumasuta.world.Track;
import ch.gdevxy.gemumasuta.world.WorldView.Line;
import ch.gdevxy.gemumasuta.world.WorldView.PersonView;
import ch.gdevxy.gemumasuta.world.WorldView.Skill;
import java.util.Collections;
import java.util.List;
import java.util.UUID;
import java.util.stream.IntStream;
import java.util.stream.Stream;
import org.junit.jupiter.api.Test;

class RepairTest {

	private static final Atmosphere SNOWY_NIGHT = new Atmosphere(DayTime.NIGHT, Season.WINTER, Weather.SNOW);

	private final Repair repair = new Repair(new Games(), Games.SHADOWRUN, BerthNine.WORLD);

	@Test
	void a_sheet_keeps_only_what_the_game_accepts() {
		PersonDraft person = repair.person(Written.PERSON);

		assertThat(person.sheet()).containsOnly(java.util.Map.entry("metatype", "Human"), java.util.Map.entry("body", "3"));
		assertThat(person.ask()).containsExactly(new Line("The rain", "It's only water, mostly.", ""));
		assertThat(person.skills()).containsExactly(new Skill("Stealth", "9"));
	}

	@Test
	void a_scene_knows_only_people_and_secrets_that_exist() {
		NewScene scene = repair.scene(Written.SCENE);

		assertThat(scene.people()).containsExactly(BerthNine.INES);
		assertThat(scene.secrets()).containsExactly(BerthNine.CARGO);
		assertThat(scene.readAloud()).containsExactly("A desk.");
		assertThat(scene.notes()).containsExactly(new Detail("Who cleaned it", "Joss, an hour ago."));
		assertThat(scene.fight()).isNull();
	}

	@Test
	void a_person_written_in_french_keeps_their_words_and_a_sheet_the_game_accepts() {
		var french = new Answers.Person("Joss", "Coursière", false, "Partir", "L'eau", "Trempée.", "Rapide.", "«\u00A0C'est vous\u00A0?\u00A0»",
				List.of(new Answers.Line("La pluie", "Ce n'est que de l'eau.", "")), List.of(), "Qu'elle a regardé dedans.",
				List.of(new Answers.SheetValue("metatype", "Humaine"), new Answers.SheetValue("body", "3 points")),
				List.of(new Answers.Skill("Discrétion", "9")), List.of(new Answers.Attack("Couteau", "2P")), "Un sac");

		PersonDraft person = repair.person(french);

		assertThat(person.sheet()).containsOnly(java.util.Map.entry("body", "3"));
		assertThat(person.hello()).isEqualTo("C'est vous\u00A0?");
		assertThat(person.skills()).containsExactly(new Skill("Discrétion", "9"));
	}

	private static final Excerpts BESTIARY = excerpts(passage(12, "Boiler Wight", "Body 5, agility 3. Steam 4P. It guards 2 kettles."),
			passage(13, "Boiler Wight", "Skills: Scalding 9."), passage(13, "Tin Cat", "Body 1. Claw 7P."));

	private static Answers.Person wight(String body, String agility, String steam, String scalding) {
		return new Answers.Person("Boiler Wight", "A spirit", false, "To guard 2 kettles.", "Cold. It has died 40 times.", "Steam.", "", "", List.of(new Answers.Line("x", "Invented.", "")), List.of(), "",
				List.of(new Answers.SheetValue("body", body), new Answers.SheetValue("agility", agility), new Answers.SheetValue("magic", "6"), new Answers.SheetValue("size", "3")),
				List.of(new Answers.Skill("Scalding", scalding)), List.of(new Answers.Attack("Steam", steam), new Answers.Attack("Claw", "7P")), "");
	}

	@Test
	void somebody_from_a_book_has_only_numbers_of_the_book() {
		var person = repair.fromBook(new Answers.FromBook(List.of(wight("5", "8", "4P", "9")), List.of(), List.of("b1")), "", BESTIARY);

		assertThat(person.sheet()).containsOnly(java.util.Map.entry("body", "5"));
		assertThat(person.skills()).containsExactly(new Skill("Scalding", "9"));
		assertThat(person.attacks()).extracting("name").containsExactly("Steam");
		assertThat(person.wants()).isEqualTo("To guard 2 kettles.");
		assertThat(person.fears()).isEqualTo("Cold.");
		assertThat(person.hello()).isEmpty();
		assertThat(person.ask()).isEmpty();
		assertThat(person.source()).isEqualTo(page(12));
	}

	@Test
	void nobody_on_the_page_is_explained() {
		assertThatThrownBy(() -> repair.fromBook(new Answers.FromBook(List.of(), List.of(), List.of()), "", BESTIARY))
				.isInstanceOf(InvalidInputException.class).hasMessageContaining("Nobody is described");
		assertThatThrownBy(() -> repair.fromBook(new Answers.FromBook(List.of(), List.of(), List.of()), "Ada", BESTIARY))
				.isInstanceOf(InvalidInputException.class).hasMessageContaining("does not describe Ada");
	}

	@Test
	void whoever_names_nobody_on_a_page_with_several_is_asked() {
		var several = new Answers.FromBook(List.of(wight("5", "3", "4P", "9")), List.of("Tin Cat", "Somebody Invented"), List.of("b1"));

		assertThatThrownBy(() -> repair.fromBook(several, "", BESTIARY)).isInstanceOf(InvalidInputException.class)
				.hasMessage("There are several on this page: Boiler Wight, Tin Cat. Say which one you mean.");
		assertThat(repair.fromBook(several, "the wight", BESTIARY).name()).isEqualTo("Boiler Wight");
	}

	@Test
	void somebody_without_a_passage_is_not_from_the_book() {
		assertThatThrownBy(() -> repair.fromBook(new Answers.FromBook(List.of(wight("5", "3", "4P", "9")), List.of(), List.of("b9")), "", BESTIARY))
				.isInstanceOf(WriterUnavailableException.class);
	}

	@Test
	void a_thing_names_a_page_only_when_the_book_has_it_with_these_numbers() {
		var shop = excerpts(passage(3, "Copper Kettle", "Holds 4 cups and costs 5 marks."));

		var finds = Repair.cue("They search", new Answers.Cue("It opens.", List.of(), "", List.of(
				new Answers.Find("Kupferkessel", "3", "Kostet 5 Mark.", "b1", "copper kettle"), new Answers.Find("Golden kettle", "1", "Costs 500 marks.", "b1", "Copper Kettle"),
				new Answers.Find("Silver spoon", "", "Shiny.", "b1", "silver spoon"), new Answers.Find("Button", "", "", "", ""), new Answers.Find(" ", "1", "", "", ""))), shop).finds();

		assertThat(finds).extracting(Find::page).containsExactly(page(3), null, null, null);
		assertThat(finds).extracting(Find::name).containsExactly("Kupferkessel", "Golden kettle", "Silver spoon", "Button");
		assertThat(finds).extracting(Find::id).doesNotHaveDuplicates().doesNotContainNull();
		assertThat(finds).noneMatch(Find::kept);
	}

	@Test
	void at_most_eight_things_are_there_to_be_taken() {
		var many = new Answers.Cue("It opens.", List.of(), "", Collections.nCopies(20, new Answers.Find("Button", "", "", "", "")));

		assertThat(Repair.cue("x", many, Excerpts.NONE).finds()).hasSize(8);
	}

	@Test
	void music_is_named_without_an_address_and_never_a_second_time() {
		var chosen = List.of(new Track(UUID.randomUUID(), "Blade Runner Blues", "Vangelis", "", null, During.SCENE));

		var music = Repair.music(new Answers.Music(List.of(
				piece("Blade runner blues", "VANGELIS", During.SCENE), piece("Rain (https://youtu.be/x)", "www.example.org/rain", null),
				piece("Mezzanine", "Massive Attack", During.FIGHT), piece("Mezzanine", "Massive Attack", During.SCENE), piece(" ", "Nobody", During.SCENE),
				piece("https://youtu.be/x", "Nobody", During.SCENE))), chosen);

		assertThat(music).containsExactly(new TrackDraft("Rain", "", "Wet.", During.SCENE), new TrackDraft("Mezzanine", "Massive Attack", "Wet.", During.FIGHT));
	}

	@Test
	void at_most_six_pieces_are_named_and_none_at_all_is_no_answer() {
		var many = IntStream.range(0, 9).mapToObj(number -> piece("Piece " + number, "x".repeat(300), During.SCENE)).toList();

		assertThat(Repair.music(new Answers.Music(many), List.of())).hasSize(6).allSatisfy(piece -> assertThat(piece.by()).hasSizeLessThanOrEqualTo(200));
		assertThatThrownBy(() -> Repair.music(new Answers.Music(List.of()), List.of())).isInstanceOf(WriterUnavailableException.class);
	}

	private static Answers.Music.Piece piece(String title, String by, During during) {
		return new Answers.Music.Piece(title, by, "Wet.", during);
	}

	@Test
	void a_scene_without_words_is_rejected() {
		Answers.Scene silent = new Answers.Scene("Office", "", Mood.INTERIOR, List.of(), List.of(" "), List.of(), List.of(), List.of(), List.of(), List.of(), List.of());

		assertThatThrownBy(() -> repair.scene(silent)).isInstanceOf(WriterUnavailableException.class);
	}

	@Test
	void opponents_are_people_who_exist_and_everybody_has_a_square_of_their_own() {
		NewScene scene = repair.scene(Written.scene("Yard", List.of(), List.of(), List.of(Written.fight("p4", "Meridian guard", "p99"))));

		FightView fight = scene.fight();
		assertThat(fight.foes()).hasSize(2).allMatch(foe -> foe.personId().equals(BerthNine.GUARD) && foe.y() >= 1);
		assertThat(fight.playerSpots()).hasSize(BerthNine.WORLD.campaign().players().size());
		assertThat(Stream.concat(fight.foes().stream().map(foe -> new Spot(foe.x(), foe.y())), fight.playerSpots().stream())).doesNotHaveDuplicates();
		assertThat(scene.people()).containsExactly(BerthNine.GUARD);
	}

	@Test
	void a_fight_without_opponents_is_no_fight() {
		assertThat(repair.scene(Written.scene("Yard", List.of(), List.of(), List.of(Written.fight("p99")))).fight()).isNull();
	}

	@Test
	void an_unknown_word_leaves_the_rest_of_an_atmosphere_and_an_unknown_time_leaves_none() {
		assertThat(repair.scene(Written.sceneIn(new Answers.Atmosphere("NIGHT", "WINTER", "SNOW"))).atmosphere()).isEqualTo(SNOWY_NIGHT);
		assertThat(repair.scene(Written.sceneIn()).atmosphere()).isNull();
		assertThat(repair.scene(Written.sceneIn(new Answers.Atmosphere("NIGHT", "", "SNOW"))).atmosphere()).isEqualTo(new Atmosphere(DayTime.NIGHT, null, Weather.SNOW));
		assertThat(repair.scene(Written.sceneIn(new Answers.Atmosphere("NIGHT", "WINTER", "HAIL"))).atmosphere()).isEqualTo(new Atmosphere(DayTime.NIGHT, Season.WINTER, null));
		assertThat(repair.scene(Written.sceneIn(new Answers.Atmosphere("NOON", "WINTER", "SNOW"))).atmosphere()).isNull();
	}

	@Test
	void what_was_planned_for_a_scene_stands() {
		ScenePlan plan = new ScenePlan("Docks", "Outside", Mood.INDUSTRIAL, SNOWY_NIGHT, "", List.of(BerthNine.VENN), List.of(BerthNine.SOLD), "");

		NewScene scene = repair.scene(Written.scene("Other", List.of("p1"), List.of("s1"), List.of(Written.fight("p4"))), plan);

		assertThat(scene.name()).isEqualTo("Docks");
		assertThat(scene.atmosphere()).isEqualTo(SNOWY_NIGHT);
		assertThat(scene.people()).containsExactly(BerthNine.VENN);
		assertThat(scene.secrets()).containsExactly(BerthNine.SOLD);
		assertThat(scene.fight()).isNull();
	}

	@Test
	void easily_missed_secrets_are_gaps_even_when_the_writer_forgets_them() {
		var atRisk = SecretChances.atRisk(BerthNine.STORY);

		assertThat(repair.gaps(new Answers.Gaps(List.of(new Answers.Gap("Who pays?", "Nobody says.", "Ines.")), List.of()), atRisk))
				.extracting("question").containsExactly("Who pays?", "How will they find out? Meridian knows the truck will be stolen tonight");
		assertThat(repair.gaps(new Answers.Gaps(List.of(), List.of(new Answers.Chance("[S3]", "The guard's radio says so."))), atRisk))
				.extracting("suggestion").containsExactly("The guard's radio says so.");
	}

	@Test
	void advice_of_the_app_is_never_offered_as_a_text_for_the_story() {
		var missed = repair.gaps(new Answers.Gaps(List.of(), List.of()), SecretChances.atRisk(BerthNine.STORY)).getFirst();

		assertThat(missed.suggestion()).isEmpty();
		assertThat(missed.why()).contains("No scene in this session lets it come out.", "one more scene");
	}

	@Test
	void a_move_of_somebody_unknown_belongs_to_the_world() {
		assertThat(repair.moves(new Answers.Aftermath(List.of(new Answers.Move("p2", "He resigns."), new Answers.Move("p50", "It snows.")))))
				.extracting("personId").containsExactly(BerthNine.TOLLIVER, null);
	}

	@Test
	void a_sketch_gets_real_ids_and_loses_what_points_nowhere() {
		Blueprint blueprint = Blueprint.of(Games.SHADOWRUN, null, Written.SKETCH);

		assertThat(blueprint.world().people()).extracting(PersonView::name).containsExactly("Ada", "Bo");
		var ada = blueprint.world().people().getFirst().id();
		var bo = blueprint.world().people().getLast().id();
		var alive = blueprint.world().secrets().getFirst().id();
		var lied = blueprint.world().secrets().getLast().id();
		assertThat(blueprint.plan().scenes()).extracting(ScenePlan::people).containsExactly(List.of(ada), List.of(bo), List.of());
		assertThat(blueprint.knows()).containsEntry(ada, List.of(lied)).containsEntry(bo, List.of(alive));
		assertThat(blueprint.plan().scenes()).filteredOn(scene -> scene.secrets().contains(lied)).hasSize(2);
		assertThat(blueprint.plan().scenes()).filteredOn(scene -> scene.secrets().contains(alive)).hasSize(2);
	}
}
