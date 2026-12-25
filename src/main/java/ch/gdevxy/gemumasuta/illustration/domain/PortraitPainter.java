package ch.gdevxy.gemumasuta.illustration.domain;

public interface PortraitPainter {

	boolean isAvailable();

	/** Takes many seconds and costs money. */
	Painting paint(String description) throws PaintingFailedException;

	record Painting(byte[] content, ImageFormat format) {
	}
}
