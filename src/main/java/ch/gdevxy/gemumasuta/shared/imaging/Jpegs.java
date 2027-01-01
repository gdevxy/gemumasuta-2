package ch.gdevxy.gemumasuta.shared.imaging;

import java.awt.image.BufferedImage;
import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import javax.imageio.IIOImage;
import javax.imageio.ImageIO;
import javax.imageio.ImageWriteParam;

public final class Jpegs {

	private static final long MOST_PIXELS = 16_000_000;
	private static final float QUALITY = 0.9f;

	private Jpegs() {
	}

	/** Looks at the size only, so that a small file cannot unfold into an enormous picture. */
	public static boolean canBeOpened(byte[] content) throws IOException {
		try (var input = ImageIO.createImageInputStream(new ByteArrayInputStream(content))) {
			var readers = ImageIO.getImageReaders(input);
			if (!readers.hasNext()) {
				return false;
			}
			var reader = readers.next();
			try {
				reader.setInput(input);
				return (long) reader.getWidth(0) * reader.getHeight(0) <= MOST_PIXELS;
			} finally {
				reader.dispose();
			}
		}
	}

	public static byte[] write(BufferedImage picture) throws IOException {
		var writer = ImageIO.getImageWritersByFormatName("jpeg").next();
		var result = new ByteArrayOutputStream();
		try (var output = ImageIO.createImageOutputStream(result)) {
			var settings = writer.getDefaultWriteParam();
			settings.setCompressionMode(ImageWriteParam.MODE_EXPLICIT);
			settings.setCompressionQuality(QUALITY);
			writer.setOutput(output);
			writer.write(null, new IIOImage(picture, null, null), settings);
		} finally {
			writer.dispose();
		}
		return result.toByteArray();
	}
}
