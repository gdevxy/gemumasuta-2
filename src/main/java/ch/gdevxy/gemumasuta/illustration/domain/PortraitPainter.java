package ch.gdevxy.gemumasuta.illustration.domain;

public interface PortraitPainter extends AutoCloseable {

	/** Asks the provider exactly once. Takes many seconds and costs money. */
	Painting paint(String description) throws PaintingFailedException;

	@Override
	void close();

	record Painting(byte[] content, ImageFormat format) {
	}
}
