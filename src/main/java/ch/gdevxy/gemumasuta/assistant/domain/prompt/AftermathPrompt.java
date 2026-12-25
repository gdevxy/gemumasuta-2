package ch.gdevxy.gemumasuta.assistant.domain.prompt;

import ch.gdevxy.gemumasuta.assistant.domain.Assignment;
import ch.gdevxy.gemumasuta.assistant.domain.Effort;
import ch.gdevxy.gemumasuta.assistant.domain.Story;
import ch.gdevxy.gemumasuta.assistant.domain.answer.Answers.Aftermath;

/** What the world does while nobody plays. */
public final class AftermathPrompt {

	private static final String TASK = """
			The evening is over. <tonight> and what the game master adds in <request> say what happened. Where they differ, the game master is right.
			Say what the world does next, before the players meet again.
			- moves: 4 to 6. "person" is the handle of whoever acts, or empty when it is a company, a crowd or the city.
			  "text" is 1 or 2 short sentences in the present tense: something they do, that others can see or feel, and that follows from tonight.
			- Each follows from what they want and fear, and from what they now know. Someone dead, gone or won over behaves like it.
			- At least one makes the players' life harder, one is a kindness with a price, and one is small and human.
			- Only what others do. Never what the players do, and never an ending: each leaves a question open.""";

	private AftermathPrompt() {
	}

	public static Assignment<Aftermath> of(Story story, String told) {
		return new Assignment<>(Aftermath.class, Effort.CAREFUL, Style.of(story.game(), TASK),
				Material.everything(story, Effort.CAREFUL.room()) + Quoted.block("request", told));
	}
}
