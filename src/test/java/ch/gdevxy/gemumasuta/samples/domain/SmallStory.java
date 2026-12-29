package ch.gdevxy.gemumasuta.samples.domain;

import ch.gdevxy.gemumasuta.ruleset.GameKeys;
import ch.gdevxy.gemumasuta.samples.domain.Story.Campaign;
import ch.gdevxy.gemumasuta.samples.domain.Story.Fight;
import ch.gdevxy.gemumasuta.samples.domain.Story.Foe;
import ch.gdevxy.gemumasuta.samples.domain.Story.Person;
import ch.gdevxy.gemumasuta.samples.domain.Story.Scene;
import ch.gdevxy.gemumasuta.samples.domain.Story.Secret;
import ch.gdevxy.gemumasuta.samples.domain.Story.Session;
import ch.gdevxy.gemumasuta.script.Atmosphere;
import ch.gdevxy.gemumasuta.script.BattleMap;
import ch.gdevxy.gemumasuta.script.DayTime;
import ch.gdevxy.gemumasuta.script.Detail;
import ch.gdevxy.gemumasuta.script.Ending;
import ch.gdevxy.gemumasuta.script.Ground;
import ch.gdevxy.gemumasuta.script.Hour;
import ch.gdevxy.gemumasuta.script.Mood;
import ch.gdevxy.gemumasuta.script.Piece;
import ch.gdevxy.gemumasuta.script.PieceKind;
import ch.gdevxy.gemumasuta.script.Season;
import ch.gdevxy.gemumasuta.script.Spot;
import ch.gdevxy.gemumasuta.script.Weather;
import ch.gdevxy.gemumasuta.world.WorldView.Line;
import java.util.List;
import java.util.Map;

/** The smallest story without flaws: one guard, one secret, two scenes, and a wall across the middle of the map. */
final class SmallStory {

	static final Foe GUARD = new Foe("guard", "Guard", 0, 0);
	static final Atmosphere AT_NIGHT = new Atmosphere(DayTime.NIGHT, Season.AUTUMN, Weather.RAIN);
	static final Spot PLAYER = new Spot(4, 0);

	private SmallStory() {
	}

	static Story flawless() {
		return with(peaceful(), fighting(GUARD, PLAYER));
	}

	static Story with(Scene... scenes) {
		var lines = List.of(new Line("The door", "It's locked.", ""));
		var guard = new Person("guard", "Guard", "Guards", false, "Sleep", "Noise", "Tired", "Slow", "Halt.", lines, lines,
				"That he is asleep", Map.of("body", "3"), List.of(), List.of(), "");
		return new Story("small", GameKeys.SHADOWRUN, "A small story", new Campaign("Small", "A door", "Quiet",
				List.of("Vesper"), List.of(guard), List.of(new Secret("key", "The key is under the mat"))),
				new Session("Small", "", "Welcome.", List.of(new Hour("01:00", "Nothing")), List.of(scenes)));
	}

	static Scene peaceful() {
		return scene(List.of("There's a door."), List.of("guard"), List.of("key"), null);
	}

	static Scene fighting(Foe foe, Spot player) {
		var map = new BattleMap(5, 1, Ground.TILE, List.of(new Piece(PieceKind.WALL, 2, 0, 1, 1), new Piece(PieceKind.VEHICLE, 3, 0, 1, 1)));
		return fighting(map, foe, player);
	}

	static Scene fighting(BattleMap map, Foe foe, Spot player) {
		return scene(List.of("There's a door."), List.of("guard"), List.of("key"), new Fight("Door", "Bang.", "He hides.",
				"It opens.", List.of(new Ending("It ends", "Quiet.")), map, List.of(foe), List.of(player)));
	}

	static Scene scene(List<String> readAloud, List<String> people, List<String> secrets, Fight fight) {
		return scene(AT_NIGHT, readAloud, people, secrets, fight);
	}

	static Scene scene(Atmosphere atmosphere, List<String> readAloud, List<String> people, List<String> secrets, Fight fight) {
		return new Scene("The door", "Outside", Mood.STREET, atmosphere, readAloud, List.of(new Detail("The mat", "It's crooked.")), List.of(),
				people, secrets, List.of("It creaks."), fight);
	}
}
