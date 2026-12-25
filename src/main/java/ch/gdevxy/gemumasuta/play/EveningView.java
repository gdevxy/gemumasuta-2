package ch.gdevxy.gemumasuta.play;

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
	public record Cue(UUID id, UUID sceneId, String prompt, String read, List<Spoken> lines, String note, boolean kept) {
	}

	public record Spoken(String who, String say, String how) {
	}
}
