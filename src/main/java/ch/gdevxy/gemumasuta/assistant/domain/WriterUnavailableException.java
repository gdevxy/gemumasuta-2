package ch.gdevxy.gemumasuta.assistant.domain;

/** The message is shown to the game master, so it says what they can do. */
public class WriterUnavailableException extends RuntimeException {

	private WriterUnavailableException(String message, Throwable cause) {
		super(message, cause);
	}

	public static WriterUnavailableException notConfigured() {
		return new WriterUnavailableException("The assistant is not set up yet. Everything else works without it.", null);
	}

	public static WriterUnavailableException tooSlow(Throwable cause) {
		return new WriterUnavailableException("The assistant took too long to answer. Please ask again.", cause);
	}

	public static WriterUnavailableException failed(Throwable cause) {
		return new WriterUnavailableException("The assistant could not answer just now. Please try again in a moment.", cause);
	}

	public static WriterUnavailableException unusable() {
		return new WriterUnavailableException("The assistant did not come up with anything usable. Please ask again.", null);
	}
}
