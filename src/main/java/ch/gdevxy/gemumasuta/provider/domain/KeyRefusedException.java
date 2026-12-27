package ch.gdevxy.gemumasuta.provider.domain;

import ch.gdevxy.gemumasuta.provider.AiProvider;
import ch.gdevxy.gemumasuta.shared.InvalidInputException;

public class KeyRefusedException extends InvalidInputException {

	private KeyRefusedException(String message) {
		super(message);
	}

	public static KeyRefusedException wrong(AiProvider provider) {
		return new KeyRefusedException("%s doesn't accept this key. Check that you copied all of it and that it may be used.".formatted(provider.title()));
	}

	/** The key may be right, but it cannot be used from here. */
	public static KeyRefusedException notAllowed(AiProvider provider) {
		return new KeyRefusedException("%s doesn't let this key be used here, so it was not kept. Check at %s what the key and its account may do."
				.formatted(provider.title(), provider.place()));
	}
}
