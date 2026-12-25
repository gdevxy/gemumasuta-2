package ch.gdevxy.gemumasuta.illustration.domain;

public class PaintingLimitReachedException extends RuntimeException {

	public PaintingLimitReachedException(int perDay) {
		super("All " + perDay + " portraits for today are painted. You can paint more tomorrow.");
	}
}
