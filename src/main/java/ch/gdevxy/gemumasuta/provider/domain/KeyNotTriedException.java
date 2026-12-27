package ch.gdevxy.gemumasuta.provider.domain;

import ch.gdevxy.gemumasuta.provider.AiProvider;

/** Nobody knows whether the key works. The message is shown to the game master. */
public class KeyNotTriedException extends RuntimeException {

	public KeyNotTriedException(AiProvider provider) {
		super("%s could not check your key just now, so it was not kept. Try again in a moment.".formatted(provider.title()));
	}
}
