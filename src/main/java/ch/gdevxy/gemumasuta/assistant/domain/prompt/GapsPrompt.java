package ch.gdevxy.gemumasuta.assistant.domain.prompt;

import ch.gdevxy.gemumasuta.assistant.domain.Assignment;
import ch.gdevxy.gemumasuta.assistant.domain.Effort;
import ch.gdevxy.gemumasuta.assistant.domain.Handles;
import ch.gdevxy.gemumasuta.assistant.domain.SecretChances.AtRisk;
import ch.gdevxy.gemumasuta.assistant.domain.Story;
import ch.gdevxy.gemumasuta.assistant.domain.answer.Answers.Gaps;
import java.util.List;
import java.util.stream.Collectors;

/** The holes in a session, found before the players find them. */
public final class GapsPrompt {

	private static final int MOST_CHANCES = 12;

	private static final String TASK = """
			Read this session as five clever, suspicious players would, and find what they will ask that the material cannot answer yet.
			- gaps: 3 to 6, the ones that would stop the game first. Look for: why nobody simply does the easy thing, how someone knows what they know,
			  who pays, what happens if they go to the wrong person first, contradictions in times and places.
			  Check that the answer is truly missing before you list it.
			  "question" is the question in a player's own words. "why" says in one sentence what in the material raises it, by name.
			  "suggestion" is one concrete answer, 1 to 3 sentences, that fits everything else and could be written down as it is.
			- chances: one for each secret listed in <easily_missed>, or an empty list if there are none. "secret" is its handle.
			  "suggestion" says in 1 or 2 sentences in which other existing scene, and through which object or person there, it could also come out.
			This is for the game master's eyes, so be plain and brief.""";

	private GapsPrompt() {
	}

	public static Assignment<Gaps> of(Story story, List<AtRisk> atRisk) {
		Handles handles = Handles.of(story.world());
		String missable = atRisk.stream().limit(MOST_CHANCES).map(risk -> handles.of(risk.secret().id())).collect(Collectors.joining(", "));
		return Assignment.fitting(Gaps.class, Effort.CAREFUL, 12_000, Style.of(story.game(), TASK),
				room -> Material.everything(story, room), Quoted.block("easily_missed", missable));
	}
}
