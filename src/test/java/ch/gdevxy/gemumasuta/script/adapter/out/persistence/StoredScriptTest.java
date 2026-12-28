package ch.gdevxy.gemumasuta.script.adapter.out.persistence;

import static org.assertj.core.api.Assertions.assertThat;

import ch.gdevxy.gemumasuta.script.Atmosphere;
import ch.gdevxy.gemumasuta.script.DayTime;
import ch.gdevxy.gemumasuta.script.Detail;
import ch.gdevxy.gemumasuta.script.Ending;
import ch.gdevxy.gemumasuta.script.Hour;
import ch.gdevxy.gemumasuta.script.Mood;
import ch.gdevxy.gemumasuta.script.Piece;
import ch.gdevxy.gemumasuta.script.PieceKind;
import ch.gdevxy.gemumasuta.script.Season;
import ch.gdevxy.gemumasuta.script.Spot;
import ch.gdevxy.gemumasuta.script.Weather;
import ch.gdevxy.gemumasuta.world.Track;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import tools.jackson.databind.json.JsonMapper;

/** These documents are in databases already. Never change them, add new ones. */
class StoredScriptTest {

	private static final UUID ANN = UUID.fromString("00000000-0000-0000-0000-000000000001");

	private final JsonMapper json = JsonMapper.builder().build();

	@Test
	void a_scene_of_the_first_version_is_read() {
		var scene = json.readValue("""
				{"name": "The booth", "place": "Docks", "mood": "INTERIOR", "readAloud": ["Rain."],
				 "lookCloser": [{"what": "Cup", "text": "Still warm"}],
				 "people": ["00000000-0000-0000-0000-000000000001"], "secrets": ["00000000-0000-0000-0000-000000000001"], "moments": ["A dog barks."],
				 "fight": {"name": "Ambush", "begin": "Now!", "plan": "They flank.", "twist": "Lights out.",
				  "endings": [{"when": "They win", "text": "Silence."}],
				  "map": {"width": 10, "height": 8, "ground": "TILE", "pieces": [{"kind": "WALL", "x": 0, "y": 0, "w": 3, "h": 1}]},
				  "foes": [{"personId": "00000000-0000-0000-0000-000000000001", "name": "Bob", "x": 2, "y": 3}],
				  "playerSpots": [{"x": 4, "y": 5}]}}""", StoredScene.class).toText();

		assertThat(scene.mood()).isEqualTo(Mood.INTERIOR);
		assertThat(scene.lookCloser()).containsExactly(new Detail("Cup", "Still warm"));
		assertThat(scene.people()).containsExactly(ANN);
		assertThat(scene.fight().endings()).containsExactly(new Ending("They win", "Silence."));
		assertThat(scene.fight().map().pieces()).containsExactly(new Piece(PieceKind.WALL, 0, 0, 3, 1));
		assertThat(scene.fight().foes()).singleElement().matches(foe -> foe.personId().equals(ANN) && foe.spot().equals(new Spot(2, 3)));
		assertThat(scene.fight().playerSpots()).containsExactly(new Spot(4, 5));
	}

	@Test
	void a_scene_from_before_atmospheres_has_none() {
		var before = json.readValue("{\"name\": \"The booth\", \"mood\": \"STREET\"}", StoredScene.class);
		var since = json.readValue("""
				{"name": "The booth", "mood": "STREET", "atmosphere": {"time": "NIGHT", "season": "WINTER", "weather": "SNOW"}}""", StoredScene.class);

		var timed = json.readValue("{\"mood\": \"TAVERN\", \"atmosphere\": {\"time\": \"DAY\"}}", StoredScene.class);

		assertThat(timed.toText().atmosphere()).isEqualTo(new Atmosphere(DayTime.DAY, null, null));
		assertThat(before.toText().atmosphere()).isNull();
		assertThat(since.toText().atmosphere()).isEqualTo(new Atmosphere(DayTime.NIGHT, Season.WINTER, Weather.SNOW));
	}

	@Test
	void a_scene_with_music_is_read() {
		var scene = json.readValue("""
				{"name": "The booth", "mood": "STREET", "music": [{"id": "00000000-0000-0000-0000-000000000001", "title": "Rain", "by": "Somebody",
				 "why": "It is wet", "link": "https://example.org/rain", "during": "FIGHT"}]}""", StoredScene.class).toText();

		assertThat(scene.music()).containsExactly(new Track(ANN, "Rain", "Somebody", "It is wet", "https://example.org/rain", Track.During.FIGHT));
	}

	@Test
	void missing_lists_are_empty() {
		var scene = json.readValue("""
				{"name": "The booth", "place": "", "mood": "STREET",
				 "fight": {"name": "", "begin": "", "plan": "", "twist": "", "map": {"width": 5, "height": 5, "ground": "TILE"}}}""", StoredScene.class).toText();
		var session = json.readValue("{\"title\": \"Friday\", \"recap\": \"\", \"opening\": \"\"}", StoredSession.class);

		assertThat(scene.readAloud()).isEmpty();
		assertThat(scene.lookCloser()).isEmpty();
		assertThat(scene.notes()).isEmpty();
		assertThat(scene.people()).isEmpty();
		assertThat(scene.secrets()).isEmpty();
		assertThat(scene.moments()).isEmpty();
		assertThat(scene.music()).isEmpty();
		assertThat(scene.fight().endings()).isEmpty();
		assertThat(scene.fight().foes()).isEmpty();
		assertThat(scene.fight().playerSpots()).isEmpty();
		assertThat(scene.fight().map().pieces()).isEmpty();
		assertThat(session.toHead().timeline()).isEmpty();
		assertThat(session.order()).isEmpty();
	}

	@Test
	void what_would_be_refused_today_is_still_read() {
		var scene = json.readValue("""
				{"name": "", "place": "%s", "mood": "STREET",
				 "fight": {"name": "", "map": {"width": 60, "height": 50, "ground": "TILE"}, "playerSpots": [{"x": 70, "y": 0}]}}"""
				.formatted("x".repeat(5_000)), StoredScene.class).toText();

		assertThat(scene.name()).isEmpty();
		assertThat(scene.place()).hasSize(5_000);
		assertThat(scene.fight().map().width()).isEqualTo(60);
	}

	@Test
	void a_session_of_the_first_version_is_read() {
		var session = json.readValue("""
				{"title": "Friday", "recap": "Before", "opening": "It rains.", "timeline": [{"at": "22:00", "what": "The van leaves"}],
				 "sceneOrder": ["00000000-0000-0000-0000-000000000001"]}""", StoredSession.class);

		assertThat(session.toHead().title()).isEqualTo("Friday");
		assertThat(session.toHead().timeline()).containsExactly(new Hour("22:00", "The van leaves"));
		assertThat(session.order()).containsExactly(ANN);
	}
}
