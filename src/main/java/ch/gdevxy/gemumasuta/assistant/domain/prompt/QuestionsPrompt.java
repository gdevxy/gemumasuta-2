package ch.gdevxy.gemumasuta.assistant.domain.prompt;

import ch.gdevxy.gemumasuta.assistant.domain.Assignment;
import ch.gdevxy.gemumasuta.assistant.domain.Effort;
import ch.gdevxy.gemumasuta.assistant.domain.answer.Answers.Questions;
import ch.gdevxy.gemumasuta.ruleset.GameSystem;
import ch.gdevxy.gemumasuta.shared.Language;

/** Five questions that turn an idea into something worth writing. */
public final class QuestionsPrompt {

	private static final String TASK = """
			The game master has an idea for a story. Ask exactly 5 questions whose answers would change it the most.
			- Each question is about this idea and could not be asked about another one. One sentence, no jargon, nothing already answered.
			- Ask about people and consequences: who is lying and why, who gets hurt if the players succeed, what is really going on,
			  what the players will want that they cannot have. One asks how it should feel at the table.
			- suggestions: exactly 3 for each, up to 15 words. Each is a complete answer that could be picked as it is, and each would make a different story.
			  No safe middle one.""";

	private QuestionsPrompt() {
	}

	/** @param language null for the language of the idea */
	public static Assignment<Questions> of(GameSystem game, Language language, String idea) {
		return new Assignment<>(Questions.class, Effort.CAREFUL, 8_000, Style.of(game, language, TASK), Quoted.block("idea", idea));
	}
}
