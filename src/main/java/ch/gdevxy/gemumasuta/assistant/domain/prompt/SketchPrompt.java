package ch.gdevxy.gemumasuta.assistant.domain.prompt;

import ch.gdevxy.gemumasuta.assistant.domain.Assignment;
import ch.gdevxy.gemumasuta.assistant.domain.Drafts.Answer;
import ch.gdevxy.gemumasuta.assistant.domain.Effort;
import ch.gdevxy.gemumasuta.assistant.domain.answer.Answers.Sketch;
import ch.gdevxy.gemumasuta.ruleset.GameSystem;
import ch.gdevxy.gemumasuta.shared.Language;
import java.util.List;
import java.util.stream.Collectors;

/** The decisions of a whole story, before anything is written out. */
public final class SketchPrompt {

	private static final String TASK = """
			Turn the idea and the answers into one story for one session. Decide everything here: others will write out each person and each scene from
			your sketch, at the same time, without seeing each other's work. So be concrete. Name the object, the date, the reason.
			First find what is really going on: something somebody did, for a reason one can understand, that is still hurting someone.
			Nobody is evil for its own sake. The obvious job hides the true one, and by the end the players have a choice with no clean answer.
			Whatever the game master said is fixed, and appears in the story.
			- title: 1 to 4 words. premise: 2 to 4 sentences for the game master, with the truth in it. tone: one short line.
			- secrets: 4 to 6, each one fact in one short sentence, that would change what the players do. Handles s1, s2 and so on.
			  Together they are the whole truth, and each can be found without the others.
			- people: 5 to 7, handles p1, p2 and so on. At least two want things that cannot both happen. At least one is on nobody's side.
			  Include those who would fight, as kinds of people with "group" true where that fits.
			  "wants" and "fears" are one short concrete line each. "look" is 1 or 2 sentences to read aloud: what a stranger sees, with one thing that does not fit.
			  "voice" is a habit of speech the game master can really do. "never" is one thing they will not admit, a clause that starts with "That".
			  "knows" lists the handles of the secrets they know. Somebody knows each secret, and nobody knows all of them.
			- session: title, and recap, which is empty because this is the first session.
			""";

	private static final String RULES = """
			Every secret belongs to at least two scenes, in different ways: seen in one, told in another. Everyone appears in at least one scene.
			One scene can end the session, wherever the players come from.""";

	private SketchPrompt() {
	}

	/** @param language null for the language of the idea */
	public static Assignment<Sketch> of(GameSystem game, Language language, String idea, List<Answer> answers) {
		String answered = answers.stream().map(answer -> "Question: " + answer.question() + "\nAnswer: " + answer.answer())
				.collect(Collectors.joining("\n"));
		return new Assignment<>(Sketch.class, Effort.DEEP, 32_000, Style.of(game, language, TASK + Shapes.plan(game) + RULES),
				Quoted.block("idea", idea) + Quoted.block("answers", answered));
	}
}
