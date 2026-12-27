package ch.gdevxy.gemumasuta.assistant.domain.prompt;

import ch.gdevxy.gemumasuta.assistant.domain.Assignment;
import ch.gdevxy.gemumasuta.assistant.domain.Effort;
import ch.gdevxy.gemumasuta.assistant.domain.Excerpts;
import ch.gdevxy.gemumasuta.assistant.domain.SessionPlan;
import ch.gdevxy.gemumasuta.assistant.domain.SessionPlan.ScenePlan;
import ch.gdevxy.gemumasuta.assistant.domain.Story;
import ch.gdevxy.gemumasuta.assistant.domain.answer.Answers.Scene;
import java.util.List;
import java.util.UUID;

/** One scene, complete enough to be read as it is. */
public final class ScenePrompt {

	private static final String NEW = """
			Write the one new scene the game master asks for. It belongs in this session and this world, and is none of the scenes that exist.
			Use the people who would really be there, and only if they would. An empty room can be a good scene.
			Let a secret come out only where it makes sense. Add a fight only if the request asks for one or the place clearly has one waiting.
			"fight" is a list with that one fight, or an empty list.
			""";

	private static final String PLANNED = """
			Write out one scene of the plan. The others are being written at the same time by someone who sees the same plan, so keep to it:
			its place, its people, its objects. Do not write what belongs to another scene, and do not borrow its details.
			Each secret the plan gives this scene has a real way to come out here. One you cannot show belongs in lookCloser as evidence.
			"fight" is a list with one fight if the plan gives this scene a fight, and otherwise an empty list.
			""";

	private static final String CONSULTED = """
			When a passage in <books> describes what you write about, such as this kind of danger, test or thing, use its numbers and names of equipment as they are.
			Where the passages do not fit the request or the story, ignore them.
			""" + BookMaterial.ABOUT;

	private ScenePrompt() {
	}

	public static Assignment<Scene> asked(Story story, String brief, Excerpts excerpts) {
		return assignment(story, excerpts.isEmpty() ? NEW : NEW + CONSULTED, List.of(), BookMaterial.of(excerpts) + Quoted.block("request", brief));
	}

	public static Assignment<Scene> planned(Story story, SessionPlan plan, ScenePlan scene) {
		return assignment(story, PLANNED, scene.people(), Material.plan(story, plan)
				+ Quoted.block("request", "Write out scene " + (plan.scenes().indexOf(scene) + 1) + ", " + scene.name() + "."));
	}

	private static Assignment<Scene> assignment(Story story, String task, List<UUID> present, String request) {
		return Assignment.fitting(Scene.class, Effort.CAREFUL, 16_000, Style.of(story, task + Shapes.scene(story.game())),
				room -> Material.around(story, present, room), request);
	}
}
