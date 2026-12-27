package ch.gdevxy.gemumasuta.assistant.domain.prompt;

import ch.gdevxy.gemumasuta.assistant.domain.Assignment;
import ch.gdevxy.gemumasuta.assistant.domain.Effort;
import ch.gdevxy.gemumasuta.assistant.domain.Excerpts;
import ch.gdevxy.gemumasuta.assistant.domain.Handles;
import ch.gdevxy.gemumasuta.assistant.domain.Story;
import ch.gdevxy.gemumasuta.assistant.domain.answer.Answers.Person;
import ch.gdevxy.gemumasuta.assistant.domain.repair.Blueprint;
import ch.gdevxy.gemumasuta.ruleset.GameSystem;
import ch.gdevxy.gemumasuta.world.WorldView.PersonView;
import java.util.List;
import java.util.stream.Collectors;

/** One person, with the exact words they say. */
public final class PersonPrompt {

	private static final String NEW = """
			Write the one new person the game master asks for, so that they belong in this story: they want something from someone already in it,
			and know a piece of what is going on, or think they do. They are nobody who exists already. If the request leaves something open, choose.
			""";

	private static final String SKETCHED = """
			Write out one person who has already been decided. Everything the material says about them stands: repeat it, and add their words, sheet,
			skills, attacks and gear. They only know the secrets listed for them, plus what anyone in their position would know.
			What they know comes out under "push", never under "ask". What they do not know, they may be wrong about.
			""";

	private static final String CONSULTED = """
			When a passage in <books> describes what you write about, such as this kind of person, use its numbers and names of equipment as they are.
			Where the passages do not fit the request or the story, ignore them.
			""" + BookMaterial.ABOUT;

	private PersonPrompt() {
	}

	public static Assignment<Person> asked(Story story, String brief, Excerpts excerpts) {
		return assignment(story, excerpts.isEmpty() ? NEW : NEW + CONSULTED, BookMaterial.of(excerpts) + Quoted.block("request", brief));
	}

	public static Assignment<Person> sketched(GameSystem game, Blueprint blueprint, PersonView person) {
		Story story = Story.of(game, blueprint.world());
		Handles handles = Handles.of(blueprint.world());
		String knows = blueprint.knows().getOrDefault(person.id(), List.of()).stream().map(handles::of).collect(Collectors.joining(", "));
		return assignment(story, SKETCHED, Material.plan(story, blueprint.plan())
				+ Quoted.block("request", "Write out " + handles.of(person.id()) + ", " + person.name() + ". Secrets they know: "
				+ (knows.isEmpty() ? "none" : knows) + "."));
	}

	private static Assignment<Person> assignment(Story story, String task, String request) {
		return Assignment.fitting(Person.class, Effort.CAREFUL, 12_000, Style.of(story, task + Shapes.person(story.game())),
				room -> Material.everything(story, room), request);
	}
}
