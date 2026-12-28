package ch.gdevxy.gemumasuta.suggestion.adapter.out.persistence;

import static org.assertj.core.api.Assertions.assertThat;

import ch.gdevxy.gemumasuta.script.Atmosphere;
import ch.gdevxy.gemumasuta.script.BattleMap;
import ch.gdevxy.gemumasuta.script.DayTime;
import ch.gdevxy.gemumasuta.script.Detail;
import ch.gdevxy.gemumasuta.script.Ending;
import ch.gdevxy.gemumasuta.script.Foe;
import ch.gdevxy.gemumasuta.script.Ground;
import ch.gdevxy.gemumasuta.script.Hour;
import ch.gdevxy.gemumasuta.script.Mood;
import ch.gdevxy.gemumasuta.script.Piece;
import ch.gdevxy.gemumasuta.script.PieceKind;
import ch.gdevxy.gemumasuta.script.PieceState;
import ch.gdevxy.gemumasuta.script.Room;
import ch.gdevxy.gemumasuta.script.Scripts.NewScene;
import ch.gdevxy.gemumasuta.script.Season;
import ch.gdevxy.gemumasuta.script.SessionId;
import ch.gdevxy.gemumasuta.script.SessionView.FightView;
import ch.gdevxy.gemumasuta.script.Spot;
import ch.gdevxy.gemumasuta.script.Thing;
import ch.gdevxy.gemumasuta.script.Weather;
import ch.gdevxy.gemumasuta.shared.Language;
import ch.gdevxy.gemumasuta.suggestion.domain.Change;
import ch.gdevxy.gemumasuta.suggestion.domain.Contents;
import ch.gdevxy.gemumasuta.suggestion.domain.Contents.SessionHead;
import ch.gdevxy.gemumasuta.suggestion.domain.Contents.StoryHead;
import ch.gdevxy.gemumasuta.suggestion.domain.Entry;
import ch.gdevxy.gemumasuta.suggestion.domain.Field;
import ch.gdevxy.gemumasuta.suggestion.domain.Rows;
import ch.gdevxy.gemumasuta.suggestion.domain.Subject;
import ch.gdevxy.gemumasuta.suggestion.domain.Target;
import ch.gdevxy.gemumasuta.world.WorldView.Attack;
import ch.gdevxy.gemumasuta.world.WorldView.Line;
import ch.gdevxy.gemumasuta.world.WorldView.SecretView;
import ch.gdevxy.gemumasuta.world.WorldView.Skill;
import ch.gdevxy.gemumasuta.world.Worlds.NewPerson;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import tools.jackson.databind.json.JsonMapper;

/** Documents like these are in databases. Never change them, add new ones. */
class StoredContentsTest {

	private static final UUID ANN = UUID.fromString("00000000-0000-0000-0000-000000000001");
	private static final UUID DEBT = UUID.fromString("00000000-0000-0000-0000-000000000002");

	private static final String FIRST_VERSION = """
			{"story": {"title": "Cold Harbour", "premise": "A ship", "tone": "Wet"},
			 "people": [{"id": "00000000-0000-0000-0000-000000000001", "name": "Ann", "role": "Smuggler", "group": true, "wants": "Out",
			  "fears": "Water", "look": "Tall", "voice": "Low", "hello": "You again.", "ask": [{"topic": "Ship", "say": "What ship?", "how": "Fast"}],
			  "push": [{"topic": "Debt", "say": "Fine.", "how": "Slow"}], "never": "Where", "sheet": {"body": "4"},
			  "skills": [{"name": "Con", "level": "5"}], "attacks": [{"name": "Knife", "effect": "2P"}], "gear": "Rope"}],
			 "secrets": [{"id": "00000000-0000-0000-0000-000000000002", "text": "Ann owes money."}],
			 "session": {"title": "Friday", "recap": "Before", "opening": "It rains.", "timeline": [{"at": "22:00", "what": "The ship leaves"}]},
			 "scenes": [{"name": "The hold", "place": "Docks", "mood": "INDUSTRIAL", "readAloud": ["Rain."],
			  "lookCloser": [{"what": "Rope", "text": "Cut"}], "notes": [{"what": "Test", "text": "Hard"}],
			  "people": ["00000000-0000-0000-0000-000000000001"], "secrets": ["00000000-0000-0000-0000-000000000002"], "moments": ["A gull."],
			  "fight": {"name": "Ambush", "begin": "Now!", "plan": "They flank.", "twist": "Lights out.",
			   "endings": [{"when": "They win", "text": "Silence."}],
			   "map": {"width": 10, "height": 8, "ground": "METAL",
			    "pieces": [{"kind": "DOOR", "thing": "GATE", "x": 1, "y": 2, "w": 3, "h": 1, "state": "LOCKED", "note": "Key", "variant": 2}],
			    "rooms": [{"name": "Hold", "x": 0, "y": 1, "w": 4, "h": 5, "ground": "WOOD", "unexplored": true, "raised": true}]},
			   "foes": [{"personId": "00000000-0000-0000-0000-000000000001", "name": "Guard", "x": 5, "y": 6}],
			   "playerSpots": [{"x": 8, "y": 7}]}}],
			 "names": {"Ann": "00000000-0000-0000-0000-000000000001", "debt": "00000000-0000-0000-0000-000000000002"}}""";

	private static final String FIRST_CHANGES = """
			{"people": [], "secrets": [], "scenes": [], "names": {}, "changes": [
			 {"id": "00000000-0000-0000-0000-000000000003", "target": {"subject": "SCENE", "id": "00000000-0000-0000-0000-000000000004",
			   "session": "00000000-0000-0000-0000-000000000005", "name": "The pier"},
			  "field": "READ_ALOUD", "entry": 1, "entries": ["aaaaaaaa", "bbbbbbbb"], "before": [["Rain."]], "after": [["Snow."]], "unread": true, "reason": "It is winter."},
			 {"id": "00000000-0000-0000-0000-000000000006", "target": {"subject": "PERSON", "id": "00000000-0000-0000-0000-000000000001", "session": null, "name": "Ann"},
			  "field": "SHEET", "entry": null, "entries": null, "before": [], "after": [["body", "4"]], "unread": false, "reason": ""}]}""";

	private static final List<Change> CHANGES = List.of(
			new Change(UUID.fromString("00000000-0000-0000-0000-000000000003"), new Target(Subject.SCENE, UUID.fromString("00000000-0000-0000-0000-000000000004"),
					new SessionId(UUID.fromString("00000000-0000-0000-0000-000000000005")), "The pier"), Field.READ_ALOUD, new Entry(1, List.of("aaaaaaaa", "bbbbbbbb")), Rows.of("Rain."), Rows.of("Snow."), true,
					"It is winter."),
			new Change(UUID.fromString("00000000-0000-0000-0000-000000000006"), new Target(Subject.PERSON, ANN, null, "Ann"), Field.SHEET, null,
					new Rows(List.of()), new Rows(List.of(List.of("body", "4"))), false, ""));

	private static final Contents CONTENTS = new Contents(new StoryHead("Cold Harbour", "A ship", "Wet"),
			List.of(new NewPerson(ANN, "Ann", "Smuggler", true, "Out", "Water", "Tall", "Low", "You again.",
					List.of(new Line("Ship", "What ship?", "Fast")), List.of(new Line("Debt", "Fine.", "Slow")), "Where", Map.of("body", "4"),
					List.of(new Skill("Con", "5")), List.of(new Attack("Knife", "2P")), "Rope")),
			List.of(new SecretView(DEBT, "Ann owes money.")),
			new SessionHead("Friday", "Before", "It rains.", List.of(new Hour("22:00", "The ship leaves"))),
			List.of(new NewScene("The hold", "Docks", Mood.INDUSTRIAL, null, List.of("Rain."), List.of(new Detail("Rope", "Cut")),
					List.of(new Detail("Test", "Hard")), List.of(ANN), List.of(DEBT), List.of("A gull."),
					new FightView("Ambush", "Now!", "They flank.", "Lights out.", List.of(new Ending("They win", "Silence.")),
							new BattleMap(10, 8, Ground.METAL,
									List.of(new Piece(PieceKind.DOOR, Thing.GATE, 1, 2, 3, 1, PieceState.LOCKED, "Key", 2)),
									List.of(new Room("Hold", 0, 1, 4, 5, Ground.WOOD, true, true)), null),
							List.of(new Foe(ANN, "Guard", 5, 6)), List.of(new Spot(8, 7))))));

	private final JsonMapper json = JsonMapper.builder().build();

	@Test
	void one_of_the_first_version_is_read() {
		var stored = json.readValue(FIRST_VERSION, StoredContents.class);

		assertThat(stored.toContents()).isEqualTo(CONTENTS);
		assertThat(stored.names()).isEqualTo(Map.of("Ann", ANN, "debt", DEBT));
	}

	@Test
	void what_is_written_is_what_was_read() {
		var written = json.writeValueAsString(StoredContents.of(CONTENTS, Map.of("Ann", ANN, "debt", DEBT), null));

		assertThat(json.readTree(written)).isEqualTo(json.readTree(FIRST_VERSION));
	}

	@Test
	void changes_of_the_first_version_are_read_and_written_the_same() {
		var changes = new Contents(null, null, null, null, null, CHANGES);

		assertThat(json.readValue(FIRST_CHANGES, StoredContents.class).toContents()).isEqualTo(changes);
		assertThat(json.readTree(json.writeValueAsString(StoredContents.of(changes, Map.of(), null))).path("changes"))
				.isEqualTo(json.readTree(FIRST_CHANGES).path("changes"));
	}

	@Test
	void one_from_before_languages_has_none() {
		assertThat(json.readValue(FIRST_VERSION, StoredContents.class).language()).isNull();
	}

	@Test
	void the_language_of_a_new_story_is_kept() {
		var written = json.writeValueAsString(StoredContents.of(CONTENTS, Map.of(), Language.FRENCH));

		assertThat(json.readTree(written).path("language").asString()).isEqualTo("fr");
		assertThat(json.readValue(written, StoredContents.class).language()).isEqualTo(Language.FRENCH);
	}

	@Test
	void the_atmosphere_of_a_scene_is_kept() {
		var snowyNight = new Atmosphere(DayTime.NIGHT, Season.WINTER, Weather.SNOW);
		var yard = new NewScene("The yard", "", Mood.STREET, snowyNight, List.of(), List.of(), List.of(), List.of(), List.of(), List.of(), null);

		var written = json.writeValueAsString(StoredContents.of(new Contents(null, null, null, null, List.of(yard)), Map.of(), null));

		assertThat(json.readValue(written, StoredContents.class).toContents().scenes()).containsExactly(yard);
	}

	@Test
	void what_is_missing_is_empty() {
		var stored = json.readValue("""
				{"people": [{"id": "00000000-0000-0000-0000-000000000001", "ask": [{}], "skills": [{}], "attacks": [{}]}],
				 "secrets": [{"id": "00000000-0000-0000-0000-000000000002"}], "session": {},
				 "scenes": [{"mood": "STREET", "lookCloser": [{}],
				  "fight": {"endings": [{}], "map": {"width": 5, "height": 5, "ground": "TILE"}}}]}""", StoredContents.class);

		var contents = stored.toContents();
		assertThat(stored.names()).isEmpty();
		assertThat(contents.story()).isNull();
		assertThat(contents.session()).isEqualTo(new SessionHead("", "", "", List.of()));
		assertThat(contents.people()).containsExactly(new NewPerson(ANN, "", "", false, "", "", "", "", "", List.of(new Line("", "", "")), List.of(),
				"", Map.of(), List.of(new Skill("", "")), List.of(new Attack("", "")), ""));
		assertThat(contents.secrets()).containsExactly(new SecretView(DEBT, ""));
		assertThat(contents.scenes()).containsExactly(new NewScene("", "", Mood.STREET, null, List.of(), List.of(new Detail("", "")), List.of(), List.of(),
				List.of(), List.of(), new FightView("", "", "", "", List.of(new Ending("", "")), new BattleMap(5, 5, Ground.TILE, List.of()),
						List.of(), List.of())));
		assertThat(json.readValue("{}", StoredContents.class).toContents()).isEqualTo(new Contents(null, null, null, null, null));
	}
}
