package ch.gdevxy.gemumasuta.suggestion;

import ch.gdevxy.gemumasuta.script.BattleMap;
import ch.gdevxy.gemumasuta.script.Foe;
import ch.gdevxy.gemumasuta.script.Ground;
import ch.gdevxy.gemumasuta.script.Mood;
import ch.gdevxy.gemumasuta.script.Scripts.NewScene;
import ch.gdevxy.gemumasuta.script.SessionView.FightView;
import ch.gdevxy.gemumasuta.suggestion.domain.Contents.SessionHead;
import ch.gdevxy.gemumasuta.suggestion.domain.Contents.StoryHead;
import ch.gdevxy.gemumasuta.suggestion.domain.Named;
import ch.gdevxy.gemumasuta.suggestion.domain.Parcel;
import ch.gdevxy.gemumasuta.suggestion.domain.SceneParcel;
import ch.gdevxy.gemumasuta.world.Worlds.NewPerson;
import java.util.List;
import java.util.Map;
import java.util.stream.Stream;

/** What an assistant might hand in. */
public final class Samples {

	public static final StoryHead COLD_HARBOUR = new StoryHead("Cold Harbour", "A ship nobody ordered", "Wet and quiet");
	public static final SessionHead LONG_NIGHT = new SessionHead("The Long Night", "", "It rains.", List.of());

	private Samples() {
	}

	public static Parcel wholeStory() {
		return new Parcel(COLD_HARBOUR, List.of(person("Mira"), person("Jonas")), List.of(secret("the ship", "The ship is empty.")),
				LONG_NIGHT, List.of(scene("The pier", List.of("Mira"), List.of("the ship")), fight("The hold", "Jonas")));
	}

	public static Parcel onlyPerson(String name) {
		return new Parcel(null, List.of(person(name)), List.of(), null, List.of());
	}

	public static Parcel personWithSecret(String name) {
		return new Parcel(null, List.of(person(name)), List.of(secret("debt", name + " owes the harbour master.")), null, List.of());
	}

	public static Parcel scenes(SceneParcel... scenes) {
		return new Parcel(null, List.of(), List.of(), null, List.of(scenes));
	}

	public static Named<NewPerson> person(String name) {
		return person(name, Map.of("body", "4"));
	}

	public static Named<NewPerson> person(String name, Map<String, String> sheet) {
		return new Named<>(name, new NewPerson(null, name + " Voss", "Smuggler", false, "A way out", null, null, null, "You again.",
				null, null, null, sheet, null, null, null));
	}

	public static Named<String> secret(String name, String text) {
		return new Named<>(name, text);
	}

	public static SceneParcel scene(String name, List<String> people, List<String> secrets) {
		return new SceneParcel(text(name, null), people, secrets, List.of());
	}

	public static SceneParcel fight(String name, String... foes) {
		return fight(name, new BattleMap(10, 8, Ground.METAL, List.of()), foes);
	}

	public static SceneParcel fight(String name, BattleMap map, String... foes) {
		var opponents = Stream.of(foes).map(foe -> new Foe(null, foe, 1, 1)).toList();
		return new SceneParcel(text(name, new FightView("Ambush", "Now!", "", "", List.of(), map, opponents, List.of())),
				List.of(foes), List.of(), List.of(foes));
	}

	private static NewScene text(String name, FightView fight) {
		return new NewScene(name, "Docks", Mood.INDUSTRIAL, null, List.of("Rain."), null, null, null, null, null, fight);
	}
}
