package ch.gdevxy.gemumasuta.play;

import ch.gdevxy.gemumasuta.bookshelf.PageRef;
import ch.gdevxy.gemumasuta.script.SessionId;
import java.util.List;
import java.util.Map;
import java.util.UUID;

/**
 * An evening as it is being played. Mirrors {@code Evening} in frontend/src/api/contract.ts.
 *
 * @param learned secrets that came out in any session so far
 */
public record EveningView(UUID id, SessionId sessionId, UUID currentSceneId, List<UUID> visited, int hour,
		Map<UUID, Integer> readUpTo, List<UUID> learned, List<Cue> cues, List<String> log, UUID battleId) {

	/**
	 * Words improvised during play. Kept ones really happened.
	 *
	 * @param sceneId null once the scene was removed
	 */
	public record Cue(UUID id, UUID sceneId, String prompt, String read, List<Spoken> lines, String note, List<Find> finds, boolean kept) {

		/** For somebody who may not know which books the game master has. */
		public Cue withoutPages() {
			var plain = finds.stream().map(find -> new Find(find.id(), find.name(), find.amount(), find.about(), null, find.kept())).toList();
			return new Cue(id, sceneId, prompt, read, lines, note, plain, kept);
		}
	}

	public record Spoken(String who, String say, String how) {
	}

	/**
	 * Something there to be taken.
	 *
	 * @param page where a book describes it, null when it is made up or the game master no longer has the book
	 * @param kept true when they took it
	 */
	public record Find(UUID id, String name, String amount, String about, PageRef page, boolean kept) {
	}
}
