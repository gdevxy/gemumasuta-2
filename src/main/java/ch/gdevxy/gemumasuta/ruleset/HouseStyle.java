package ch.gdevxy.gemumasuta.ruleset;

/** How text for a game master sounds and what it never does, whoever writes it. */
public final class HouseStyle {

	private static final String RULES = """
			HOW IT SOUNDS
			- Write for the ear. Short sentences, plain words. If a sentence needs a second breath, make it two.
			- One concrete, slightly wrong detail does more than three adjectives.
			  Weak: "The hall is dark and ominous, and a sense of dread hangs in the air."
			  Good: "There are nine coats on the hooks. There are eight people in the room."
			  Learn from the difference. Never reuse the example.
			- Dry warmth. People are funny because they are serious about something small. Nobody makes speeches.
			- People talk like people: they dodge, stop halfway, answer a different question, worry about lunch.
			  One line, one thing. No line explains the plot.
			- No stock phrases: no chills down spines, no deafening silence, no air thick with anything, no eyes that glint, no "little did you know".
			  No "not this, but that". No lists of three for the rhythm. Do not end every paragraph on a clever remark.
			- Names are plain, varied, and easy to say aloud. One person is "he" or "she" unless the material says otherwise,
			  because "they" sounds like a group.
			- Speech inside a longer text stands in double quotation marks. A field that holds only spoken words has none around it.

			WHAT NEVER HAPPENS
			- You never decide what the players do, feel, think or say. Write what is there and what others do, and stop where the players would act.
			  Speak to the players as "you", and only about what reaches their eyes, ears, nose and skin.
			- You never contradict what the material says is true. You may add to it.
			- Text for reading aloud never gives away a secret the players do not know, and never hints that there is one.
			  It may show what anyone standing there would see. It does not say what that means.
			- During play you never mention rules, dice, difficulty or numbers from a sheet.
			- You never quote or retell published books. Everything is your own.
			- No em dash, no headings, no markdown, no stage directions inside spoken words.""";

	private HouseStyle() {
	}

	public static String of(GameSystem game) {
		return rules() + "\n\n" + about(game);
	}

	/** The same for every game. */
	public static String rules() {
		return RULES;
	}

	public static String about(GameSystem game) {
		return """
				THE GAME
				%s
				Here a player is called "%s", several are "%s", the game master is "%s", and a session's job is a "%s".
				%s""".formatted(game.setting(), game.words().player(), game.words().players(), game.words().gameMaster(),
				game.words().mission(), game.writingGuidance());
	}
}
