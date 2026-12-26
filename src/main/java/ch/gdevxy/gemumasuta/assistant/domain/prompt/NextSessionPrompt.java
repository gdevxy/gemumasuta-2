package ch.gdevxy.gemumasuta.assistant.domain.prompt;

import ch.gdevxy.gemumasuta.assistant.domain.Assignment;
import ch.gdevxy.gemumasuta.assistant.domain.Effort;
import ch.gdevxy.gemumasuta.assistant.domain.Story;
import ch.gdevxy.gemumasuta.assistant.domain.answer.Answers.Plan;
import java.util.List;

/** The decisions of the next evening, before its scenes are written out. */
public final class NextSessionPrompt {

	private static final String TASK = """
			Plan the next evening. It grows out of what happened in <tonight> and out of what the world has done since, in <moves>. All of that is true.
			Others will write out each scene from your plan, at the same time, without seeing each other's work. So be concrete.
			The players' choices last time must show: somebody is better or worse off because of them, and says so.
			Use only people who exist, by their handles, and only those who are alive and could be there. Bring up what was left open. Do not replay a scene.
			- title: 1 to 4 words.
			- recap: 4 to 7 sentences to read aloud, starting the way one would say "Last time". Only what the players saw, did or learned,
			  told to them as "you". If something was not recorded, leave it out.
			""";

	private static final String RULES = """
			The opening happens some time after the last evening, and one of the moves arrives at the players' door in person.
			A secret the players do not know yet belongs to at least two scenes if it comes up at all. One they know is not listed again.""";

	private NextSessionPrompt() {
	}

	public static Assignment<Plan> of(Story story, List<String> moves) {
		return Assignment.fitting(Plan.class, Effort.DEEP, 32_000, Style.of(story.game(), TASK + Shapes.plan(story.game()) + RULES),
				room -> Material.everything(story, room), Quoted.block("moves", String.join("\n", moves)));
	}
}
