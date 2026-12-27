package ch.gdevxy.gemumasuta.assistant.domain;

import ch.gdevxy.gemumasuta.provider.AiProvider;
import ch.gdevxy.gemumasuta.provider.Job;

/** The message is shown to the game master, so it says what they can do. */
public class WriterUnavailableException extends RuntimeException {

	private final boolean charged;
	private final boolean worthRepeating;

	private WriterUnavailableException(String message, boolean charged, boolean worthRepeating, Throwable cause) {
		super(message, cause);
		this.charged = charged;
		this.worthRepeating = worthRepeating;
	}

	public static WriterUnavailableException withoutKey() {
		return new WriterUnavailableException("Add a key in your profile to have things written for you. Everything else works without it.", false, false, null);
	}

	public static WriterUnavailableException keyRefused(AiProvider provider, Throwable cause) {
		return new WriterUnavailableException("%s no longer accepts your key. Replace it in your profile.".formatted(provider.title()), false, false, cause);
	}

	public static WriterUnavailableException noCredit(AiProvider provider, Throwable cause) {
		return new WriterUnavailableException(
				"Your credit at %s is used up. Add some there, or write with another key.".formatted(provider.title()), false, false, cause);
	}

	/** The key is fine, but it or its account may not write yet. */
	public static WriterUnavailableException notAllowed(AiProvider provider, Throwable cause) {
		return new WriterUnavailableException(
				"%s knows your key, but doesn't let it write yet. %s".formatted(provider.title(), provider.howToAllow(Job.WRITING)), false, false, cause);
	}

	public static WriterUnavailableException noBilling(AiProvider provider, Throwable cause) {
		return new WriterUnavailableException("%s asks for billing before it writes with your key. Turn it on at %s, or write with another key."
				.formatted(provider.title(), provider.place()), false, false, cause);
	}

	public static WriterUnavailableException dayUsedUp(AiProvider provider, Throwable cause) {
		return new WriterUnavailableException("Your key has reached its limit at %s for today. Go on tomorrow, or write with another key.".formatted(provider.title()),
				false, false, cause);
	}

	/** The provider turned the call away, and will do so again. */
	public static WriterUnavailableException refused(AiProvider provider, Throwable cause) {
		return new WriterUnavailableException("%s turned this down. Put it differently, or write with another key.".formatted(provider.title()), false, false, cause);
	}

	/** The provider had no time for the call, or could not be reached. */
	public static WriterUnavailableException busy(Throwable cause) {
		return new WriterUnavailableException("The assistant is very busy just now. Please try again in a moment.", false, true, cause);
	}

	public static WriterUnavailableException tooSlow(Throwable cause) {
		return new WriterUnavailableException("The assistant took too long to answer. Please ask again.", true, false, cause);
	}

	/** The call was sent, and nobody knows how much of it was done. */
	public static WriterUnavailableException interrupted(Throwable cause) {
		return new WriterUnavailableException("The assistant was interrupted. Please ask again.", true, false, cause);
	}

	public static WriterUnavailableException unusable() {
		return unusable(null);
	}

	public static WriterUnavailableException unusable(Throwable cause) {
		return new WriterUnavailableException("The assistant did not come up with anything usable. Please ask again.", true, true, cause);
	}

	/** Whether the provider did work that costs money. */
	public boolean charged() {
		return charged;
	}

	public boolean worthRepeating() {
		return worthRepeating;
	}
}
