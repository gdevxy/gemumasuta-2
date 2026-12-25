package ch.gdevxy.gemumasuta.world.domain;

import ch.gdevxy.gemumasuta.shared.Inputs;
import ch.gdevxy.gemumasuta.world.WorldView.Attack;
import ch.gdevxy.gemumasuta.world.WorldView.Line;
import ch.gdevxy.gemumasuta.world.WorldView.Skill;
import java.util.List;
import java.util.Map;

/**
 * Who a person is, in the game master's words. The sheet's meaning belongs to the game.
 * The constructor accepts whatever was stored. What a game master writes goes through {@link #written}.
 */
public record Profile(String name, String role, boolean group, String wants, String fears, String look, String voice,
		String hello, List<Line> ask, List<Line> push, String never, Map<String, String> sheet, List<Skill> skills, List<Attack> attacks,
		String gear) {

	private static final int LONGEST_NAME = 200;
	private static final int LONGEST_TEXT = 5000;
	private static final int MOST_LINES = 60;
	private static final int MOST_SKILLS = 60;
	private static final int MOST_ATTACKS = 30;

	public static Profile written(String name, String role, boolean group, String wants, String fears, String look,
			String voice, String hello, List<Line> ask, List<Line> push, String never, Map<String, String> sheet,
			List<Skill> skills, List<Attack> attacks, String gear) {
		return new Profile(Inputs.requiredText("The name", name, LONGEST_NAME),
				Inputs.text("The role", role, LONGEST_NAME),
				group,
				Inputs.text("What they want", wants, LONGEST_TEXT),
				Inputs.text("What they fear", fears, LONGEST_TEXT),
				Inputs.text("How they look", look, LONGEST_TEXT),
				Inputs.text("How they sound", voice, LONGEST_TEXT),
				Inputs.text("Their first words", hello, LONGEST_TEXT),
				lines("Answers to questions", ask),
				lines("Lines for when it gets serious", push),
				Inputs.text("What they never say", never, LONGEST_TEXT),
				sheet == null ? Map.of() : sheet,
				Inputs.list("Skills", skills, MOST_SKILLS).stream().map(Profile::written).toList(),
				Inputs.list("Attacks", attacks, MOST_ATTACKS).stream().map(Profile::written).toList(),
				Inputs.text("Their gear", gear, LONGEST_TEXT));
	}

	public Profile withSheet(Map<String, String> sheet) {
		return new Profile(name, role, group, wants, fears, look, voice, hello, ask, push, never, sheet, skills, attacks, gear);
	}

	private static List<Line> lines(String what, List<Line> lines) {
		return Inputs.list(what, lines, MOST_LINES).stream().map(Profile::written).toList();
	}

	private static Line written(Line line) {
		return new Line(Inputs.text("The topic of a line", line.topic(), LONGEST_NAME),
				Inputs.text("A line to say", line.say(), LONGEST_TEXT),
				Inputs.text("How to say a line", line.how(), LONGEST_TEXT));
	}

	private static Skill written(Skill skill) {
		return new Skill(Inputs.text("The name of a skill", skill.name(), LONGEST_NAME),
				Inputs.text("The level of a skill", skill.level(), LONGEST_NAME));
	}

	private static Attack written(Attack attack) {
		return new Attack(Inputs.text("The name of an attack", attack.name(), LONGEST_NAME),
				Inputs.text("The effect of an attack", attack.effect(), LONGEST_TEXT));
	}
}
