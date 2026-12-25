package ch.gdevxy.gemumasuta.illustration.domain;

/** No picture came out of it. The message is shown to the game master. */
public class PaintingFailedException extends RuntimeException {

	private final boolean free;

	private PaintingFailedException(String message, boolean free, Throwable cause) {
		super(message, cause);
		this.free = free;
	}

	/** False when the provider may have done the work, which then has to be paid for. */
	public boolean isFree() {
		return free;
	}

	public static PaintingFailedException notConfigured() {
		return new PaintingFailedException("Portraits are not available, because no key for the painter is set up. Everything else works without it.", true, null);
	}

	public static PaintingFailedException unreachable(Throwable cause) {
		return new PaintingFailedException("The painter could not be reached. Try again in a moment.", true, cause);
	}

	public static PaintingFailedException refused(Throwable cause) {
		return new PaintingFailedException("The painter turned this down. Try again later, or describe their look differently.", true, cause);
	}

	public static PaintingFailedException noAnswer(Throwable cause) {
		return new PaintingFailedException("The painter did not answer. Try again in a moment.", false, cause);
	}

	public static PaintingFailedException noPicture() {
		return new PaintingFailedException("The painter returned no picture. Try again, or describe their look differently.", false, null);
	}
}
