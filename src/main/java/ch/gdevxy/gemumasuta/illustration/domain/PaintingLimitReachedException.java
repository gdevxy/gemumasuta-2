package ch.gdevxy.gemumasuta.illustration.domain;

public class PaintingLimitReachedException extends RuntimeException {

	private PaintingLimitReachedException(String message) {
		super(message);
	}

	public static PaintingLimitReachedException today(int perDay) {
		return new PaintingLimitReachedException("All " + perDay + " portraits for today are painted. You can paint more tomorrow.");
	}

	public static PaintingLimitReachedException atOnce() {
		return new PaintingLimitReachedException("Two portraits are already being painted. Wait until one is ready.");
	}
}
