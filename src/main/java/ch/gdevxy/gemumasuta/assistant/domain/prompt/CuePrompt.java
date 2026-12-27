package ch.gdevxy.gemumasuta.assistant.domain.prompt;

import ch.gdevxy.gemumasuta.assistant.domain.Assignment;
import ch.gdevxy.gemumasuta.assistant.domain.Effort;
import ch.gdevxy.gemumasuta.assistant.domain.Excerpts;
import ch.gdevxy.gemumasuta.assistant.domain.Story;
import ch.gdevxy.gemumasuta.assistant.domain.answer.Answers.Cue;
import ch.gdevxy.gemumasuta.script.SessionView.SceneView;

/** Words for something the players did that nobody wrote for. */
public final class CuePrompt {

	private static final String TASK = """
			It is the middle of the game. The players just did something the game master has no words for. It is in <request>.
			Tell what comes of it, starting right after what they did. They really did it, however odd it is, so the world answers seriously.
			- Something changes. They get what they went for, or part of it, or something else, and it costs or reveals something small.
			  Never "nothing happens", never a refusal, never a hint at what they should have done. If it cannot work, show what stops it, and leave another way open.
			- Stay in the scene they are in, with the people who are there, unless what they did reaches further.
			  Do not repeat what they have already heard. Do not start a scene that is waiting for them elsewhere.
			- read: 40 to 90 words to read aloud. It stops where the players would react.
			- lines: 0 to 2 things people say after that, up to 30 words each, not repeated in "read". "who" is their name, or what a stranger looks like.
			  "how" is a few words on how to say it, and may be empty.
			- note: for the game master only, one plain sentence that is true from now on because of this.
			- finds: what is there to be taken, when what they did is about searching, taking, robbing or buying something. Otherwise an empty list, which is usual.
			  At most 8, mostly 1 to 4. They fit this person, this place and this story first, and what the story says somebody carries is there. Poor people have poor things.
			  "name" is what to call it, "amount" how much of it there is and may be empty, "about" is one sentence: what it is, what it is worth or what it does.
			  When a passage in <books> describes the thing, "from" is its handle, "inBook" is what the passage calls it, copied letter by letter,
			  and the numbers in "about" are those of the passage. When you made it up, both are empty. Never use a thing only because a passage has it.
			Anyone who speaks knows only what they would know, and hides what they would hide. A secret stays unspoken unless what the players did earns it.
			""" + BookMaterial.ABOUT;

	private CuePrompt() {
	}

	public static Assignment<Cue> of(Story story, SceneView scene, String whatHappened, Excerpts excerpts) {
		return Assignment.fitting(Cue.class, Effort.QUICK, 6_000, Style.of(story, TASK),
				room -> Material.at(story, scene, scene.people(), room), BookMaterial.of(excerpts) + Quoted.block("request", whatHappened));
	}
}
