package ch.gdevxy.gemumasuta.assistant.domain;

/** The message is shown to the game master, so it says what they can do. */
public class WriterUnavailableException extends RuntimeException {

	private final boolean charged;
	private final boolean worthRepeating;

	private WriterUnavailableException(String message, boolean charged, boolean worthRepeating, Throwable cause) {
		super(message, cause);
		this.charged = charged;
		this.worthRepeating = worthRepeating;
	}

	public static WriterUnavailableException notConfigured() {
		return new WriterUnavailableException("The assistant is not set up yet. Everything else works without it.", false, false, null);
	}

	/** The provider turned the call away, and will do so again. */
	public static WriterUnavailableException refused(Throwable cause) {
		return new WriterUnavailableException("The assistant could not answer just now. Please try again in a moment.", false, false, cause);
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
