package ch.gdevxy.gemumasuta.illustration.domain;

import ch.gdevxy.gemumasuta.provider.AiProvider;
import ch.gdevxy.gemumasuta.provider.Job;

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

	public static PaintingFailedException withoutKey() {
		return new PaintingFailedException("Add a key in your profile to have portraits painted, or upload a picture you already have.", true, null);
	}

	public static PaintingFailedException withoutKeyFor(AiProvider provider) {
		return new PaintingFailedException("There is no key for %s yet. Add one in your profile.".formatted(provider.title()), true, null);
	}

	public static PaintingFailedException keyRefused(AiProvider provider, Throwable cause) {
		return new PaintingFailedException("%s no longer accepts your key. Replace it in your profile.".formatted(provider.title()), true, cause);
	}

	public static PaintingFailedException noCredit(AiProvider provider, Throwable cause) {
		return new PaintingFailedException("Your credit at %s is used up. Add some there, or paint with another key.".formatted(provider.title()), true, cause);
	}

	/** The key is fine, but it or its account may not paint yet. */
	public static PaintingFailedException notAllowed(AiProvider provider, Throwable cause) {
		return new PaintingFailedException(
				"%s knows your key, but doesn't let it paint yet. %s".formatted(provider.title(), provider.howToAllow(Job.PAINTING)), true, cause);
	}

	public static PaintingFailedException noBilling(AiProvider provider, Throwable cause) {
		return new PaintingFailedException("%s asks for billing before it paints with your key. Turn it on at %s, or upload a picture."
				.formatted(provider.title(), provider.place()), true, cause);
	}

	public static PaintingFailedException dayUsedUp(AiProvider provider, Throwable cause) {
		return new PaintingFailedException("Your key has reached its limit at %s for today. Go on tomorrow, or paint with another key.".formatted(provider.title()), true, cause);
	}

	public static PaintingFailedException busy(Throwable cause) {
		return new PaintingFailedException("The painter is very busy just now. Try again in a moment.", true, cause);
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
