package ch.gdevxy.gemumasuta.assistant.domain.prompt;

import ch.gdevxy.gemumasuta.assistant.domain.Assignment;
import ch.gdevxy.gemumasuta.assistant.domain.Effort;
import ch.gdevxy.gemumasuta.assistant.domain.Handles;
import ch.gdevxy.gemumasuta.assistant.domain.Story;
import ch.gdevxy.gemumasuta.assistant.domain.answer.Answers.Line;
import ch.gdevxy.gemumasuta.script.SessionView.SceneView;
import ch.gdevxy.gemumasuta.world.WorldView.PersonView;
import java.util.List;

/** What a person answers when the players say something nobody prepared. */
public final class ReplyPrompt {

	private static final String TASK = """
			It is the middle of the game. The players just said something to one person, and need that person's answer. Both are in <request>.
			The material is the game master's view. This person has not read it. First work out, without writing it down:
			- What do they know? Their role, their own prepared words, what they never admit, and what they saw in this session. Nothing else.
			  A secret that touches none of these is news to them, and they answer from what they wrongly believe.
			- What do they hide, and what do they want from these people right now?
			Then answer the way they talk, and like the lines prepared for them, without repeating one.
			- say: their exact words and nothing around them. 1 to 4 short sentences, up to 45 words. They answer what was said, even if by dodging it.
			  They give the players something to go on. They tell something hidden only if the players have done what one of their "when it gets serious" lines describes,
			  and never what they never admit.
			- topic: 1 to 4 words that name what was said.
			- how: up to 12 words for the game master: how to say it, or what in it is a lie.""";

	private ReplyPrompt() {
	}

	public static Assignment<Line> of(Story story, SceneView scene, PersonView person, String said) {
		return Assignment.fitting(Line.class, Effort.QUICK, 4_000, Style.of(story, TASK),
				room -> Material.at(story, scene, List.of(person.id()), room), Quoted.block("request",
						"Who answers: " + Handles.of(story.world()).of(person.id()) + ", " + person.name() + "\nThe players say: " + said));
	}
}
