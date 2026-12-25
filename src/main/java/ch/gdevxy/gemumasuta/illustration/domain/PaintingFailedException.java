package ch.gdevxy.gemumasuta.illustration.domain;

/** No picture came out of it. The message is shown to the game master. */
public class PaintingFailedException extends RuntimeException {

	private PaintingFailedException(String message, Throwable cause) {
		super(message, cause);
	}

	public static PaintingFailedException notConfigured() {
		return new PaintingFailedException("Portraits are not available, because no key for the painter is set up. Everything else works without it.", null);
	}

	public static PaintingFailedException noAnswer(Throwable cause) {
		return new PaintingFailedException("The painter did not answer. Try again in a moment.", cause);
	}

	public static PaintingFailedException noPicture() {
		return new PaintingFailedException("The painter returned no picture. Try again, or describe their look differently.", null);
	}
}
