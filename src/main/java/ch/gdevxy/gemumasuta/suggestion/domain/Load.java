package ch.gdevxy.gemumasuta.suggestion.domain;

import ch.gdevxy.gemumasuta.shared.InvalidInputException;

/** How much waits for one game master. All of it is kept until they decide, so it has to end somewhere. */
public record Load(int suggestions, long length) {

	private static final int MOST_SUGGESTIONS = 50;
	private static final int LONGEST = 10 * Suggestion.LONGEST;

	public void checkRoomForAnother() {
		if (suggestions >= MOST_SUGGESTIONS) {
			throw new InvalidInputException("%d suggestions are waiting, which is the most. The game master has to keep or discard some in Gemumasuta first"
					.formatted(MOST_SUGGESTIONS));
		}
	}

	public void checkRoomFor(int more) {
		if (length + more > LONGEST) {
			throw new InvalidInputException("What is waiting would be too long together: %d characters, and %d is the most. The game master has to keep or discard some in Gemumasuta first"
					.formatted(length + more, LONGEST));
		}
	}
}
