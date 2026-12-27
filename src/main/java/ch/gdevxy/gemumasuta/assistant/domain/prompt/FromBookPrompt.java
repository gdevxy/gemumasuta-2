package ch.gdevxy.gemumasuta.assistant.domain.prompt;

import ch.gdevxy.gemumasuta.assistant.domain.Assignment;
import ch.gdevxy.gemumasuta.assistant.domain.Effort;
import ch.gdevxy.gemumasuta.assistant.domain.Excerpts;
import ch.gdevxy.gemumasuta.assistant.domain.Story;
import ch.gdevxy.gemumasuta.assistant.domain.answer.Answers.FromBook;

/** Somebody a book describes, brought into a story with the numbers of the book. */
public final class FromBookPrompt {

	private static final String TASK = """
			The game master opened a book at a page and wants one creature or person from it in their story. The passages in <books> are that page and the next one,
			in their order. A description that begins on the page may go on there. <request> says who is meant, or that nobody was named.
			- people: a list with the one who is meant. An empty list when nobody like that is described, or when the page only mentions them without describing them.
			- others: the names of everybody else whose description begins on the first page, as the page writes them. Usually empty.
			- from: the handles of all passages that describe the one who is meant, and of no others.

			The numbers belong to the book:
			- Copy every number exactly. Do not convert, round, correct or work out anything.
			- What the passages do not say stays out: leave out the key of the sheet, the skill or the attack. Never fill a gap with what you remember or find likely.

			The person:
			- name: as the book has it, in the language of the story when there is a usual word. role: what they are, in a few words.
			  group is true when several of them are usually met at a time.
			- wants, fears, never: one short line each, only if it follows from the passages. Otherwise empty.
			- look: 1 or 2 sentences to read aloud, in your own words, from what the passages say. voice: how to play them, in a short sentence.
			- hello: what they say or do first, 1 or 2 sentences to read aloud. For a beast, a sound or a movement.
			- ask, push: empty lists.
			- gear: what they carry, as far as the passages say.
			- skills: what they are good at, with "level" as in the book. attacks: every attack, with "effect" short and in the notation of the book.
			  Special traits and actions that matter in a fight are attacks as well, with what they do in one sentence.
			- sheet: pairs of key and value. Use only these keys:
			""";

	private FromBookPrompt() {
	}

	/** @param who empty when the page is expected to have only one */
	public static Assignment<FromBook> of(Story story, String who, Excerpts excerpts) {
		return Assignment.fitting(FromBook.class, Effort.CAREFUL, 12_000, Style.of(story, BookMaterial.ABOUT + "\n" + TASK + Shapes.fields(story.game())),
				room -> Material.everything(story, room), BookMaterial.of(excerpts)
						+ Quoted.block("request", who.isEmpty() ? "Nobody was named. Take the first one whose description begins on the page." : "Who is meant: " + who));
	}
}
