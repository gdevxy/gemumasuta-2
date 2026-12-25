package ch.gdevxy.gemumasuta.world.domain;

import ch.gdevxy.gemumasuta.world.WorldView.Attack;
import ch.gdevxy.gemumasuta.world.WorldView.Line;
import java.util.List;
import java.util.Map;

/** Who a person is, in the game master's words. The sheet's meaning belongs to the game. */
public record Profile(String name, String role, boolean group, String wants, String fears, String look, String voice,
		String hello, List<Line> ask, List<Line> push, String never, Map<String, String> sheet, List<Attack> attacks,
		String gear) {

	private static final int MOST_LINES = 60;
	private static final int MOST_ATTACKS = 30;

	public Profile {
		name = Limits.requiredText("The name", name, Limits.NAME);
		role = Limits.text("The role", role, Limits.NAME);
		wants = Limits.text("What they want", wants, Limits.LONG_TEXT);
		fears = Limits.text("What they fear", fears, Limits.LONG_TEXT);
		look = Limits.text("How they look", look, Limits.LONG_TEXT);
		voice = Limits.text("How they sound", voice, Limits.LONG_TEXT);
		hello = Limits.text("Their first words", hello, Limits.LONG_TEXT);
		ask = lines("Answers to questions", ask);
		push = lines("Lines for when it gets serious", push);
		never = Limits.text("What they never say", never, Limits.LONG_TEXT);
		sheet = sheet == null ? Map.of() : sheet;
		attacks = Limits.list("Attacks", attacks, MOST_ATTACKS).stream().map(Profile::tidy).toList();
		gear = Limits.text("Their gear", gear, Limits.LONG_TEXT);
	}

	public Profile withSheet(Map<String, String> sheet) {
		return new Profile(name, role, group, wants, fears, look, voice, hello, ask, push, never, sheet, attacks, gear);
	}

	private static List<Line> lines(String what, List<Line> lines) {
		return Limits.list(what, lines, MOST_LINES).stream().map(Profile::tidy).toList();
	}

	private static Line tidy(Line line) {
		return new Line(Limits.text("The topic of a line", line.topic(), Limits.NAME),
				Limits.text("A line to say", line.say(), Limits.LONG_TEXT),
				Limits.text("How to say a line", line.how(), Limits.LONG_TEXT));
	}

	private static Attack tidy(Attack attack) {
		return new Attack(Limits.text("The name of an attack", attack.name(), Limits.NAME),
				Limits.text("The effect of an attack", attack.effect(), Limits.LONG_TEXT));
	}
}
