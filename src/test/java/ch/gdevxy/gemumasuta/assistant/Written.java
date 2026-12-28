package ch.gdevxy.gemumasuta.assistant;

import ch.gdevxy.gemumasuta.assistant.domain.answer.Answers;
import ch.gdevxy.gemumasuta.script.Ground;
import ch.gdevxy.gemumasuta.script.Mood;
import ch.gdevxy.gemumasuta.script.PieceKind;
import java.util.List;

/** Believable answers of the writer, with the mistakes it makes. */
public final class Written {

	public static final Answers.Person PERSON = new Answers.Person("Joss", "A courier", false, "Out", "Water", "Soaked.", "Fast.", "Are you them?",
			List.of(new Answers.Line("The rain", "It's only water\u2014mostly.", ""), new Answers.Line("Nothing", " ", "")), List.of(), "That she looked inside.",
			List.of(new Answers.SheetValue("metatype", "human"), new Answers.SheetValue("body", "3 (4)"), new Answers.SheetValue("agility", "quick"),
					new Answers.SheetValue("luck", "9")),
			List.of(new Answers.Skill("Stealth", "9"), new Answers.Skill("Cooking", " ")), List.of(new Answers.Attack("Knife", "2P")), "A bag");

	public static final Answers.Scene SCENE = scene("The office", List.of("p1", "p9"), List.of("s1", "s7"), List.of());

	public static final Answers.Sketch SKETCH = new Answers.Sketch("Cold", "A premise.", "Dry",
			List.of(new Answers.SketchedSecret("s1", "He is alive"), new Answers.SketchedSecret("truth", "She lied")),
			List.of(sketched("p4", "Ada", List.of("truth")), sketched("p7", "Bo", List.of("s1", "s9"))),
			new Answers.Plan("One night", "", "It rains.", List.of(new Answers.Hour("01:00", "It starts")),
					List.of(planned("Bar", List.of("p4"), List.of("s1"), ""), planned("Yard", List.of("P7", "p1"), List.of(), "Over the truck"),
							planned("Roof", List.of(), List.of("truth", "nope"), ""))));

	private Written() {
	}

	public static Answers.Scene scene(String name, List<String> people, List<String> secrets, List<Answers.Fight> fight) {
		return new Answers.Scene(name, "Third floor", Mood.INTERIOR, List.of(), List.of("A desk.", " "), List.of(new Answers.Detail("The desk", "Clean.")),
				List.of(new Answers.Detail("Who cleaned it", "Joss, an hour ago."), new Answers.Detail("Nothing", " ")), people,
				secrets, List.of("The phone rings."), fight);
	}

	public static Answers.Scene sceneIn(Answers.Atmosphere... atmosphere) {
		return new Answers.Scene("The yard", "", Mood.STREET, List.of(atmosphere), List.of("Gravel."), List.of(), List.of(), List.of(), List.of(), List.of(), List.of());
	}

	public static Answers.Fight fight(String... foes) {
		return new Answers.Fight("The yard", "It breaks out.", "They run.", "The light goes.", List.of(new Answers.Ending("They win", "Quiet.")),
				new Answers.BattleMap(20, 12, Ground.CONCRETE, List.of(), List.of(new Answers.Piece(PieceKind.WALL, "", 0, 0, 20, 1))),
				List.of(foes).stream().map(person -> new Answers.Foe(person, "Hat", 5, 0)).toList(), List.of(new Answers.Spot(15, 8)));
	}

	private static Answers.SketchedPerson sketched(String handle, String name, List<String> knows) {
		return new Answers.SketchedPerson(handle, name, "Someone", false, "More", "Less", "Tall.", "Slow.", "That it hurts.", knows);
	}

	private static Answers.PlannedScene planned(String name, List<String> people, List<String> secrets, String fight) {
		return new Answers.PlannedScene(name, "Somewhere", Mood.STREET, List.of(), "An idea", people, secrets, fight);
	}
}
