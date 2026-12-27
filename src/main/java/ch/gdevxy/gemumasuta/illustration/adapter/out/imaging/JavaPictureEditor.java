package ch.gdevxy.gemumasuta.illustration.adapter.out.imaging;

import ch.gdevxy.gemumasuta.illustration.MapPictures.Area;
import ch.gdevxy.gemumasuta.illustration.domain.PictureEditor;
import java.awt.Color;
import java.awt.image.BufferedImage;
import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.UncheckedIOException;
import java.util.List;
import java.util.Optional;
import javax.imageio.IIOImage;
import javax.imageio.ImageIO;
import javax.imageio.ImageWriteParam;
import org.springframework.stereotype.Component;

@Component
class JavaPictureEditor implements PictureEditor {

	private static final long MOST_PIXELS = 16_000_000;
	private static final float QUALITY = 0.9f;

	@Override
	public Optional<byte[]> redraw(byte[] content) {
		try {
			return isReasonable(content) ? Optional.of(jpeg(paint(content))) : Optional.empty();
		} catch (IOException | IllegalArgumentException _) {
			return Optional.empty();
		}
	}

	@Override
	public byte[] darken(byte[] content, List<Area> areas) {
		try {
			var picture = paint(content);
			var brush = picture.createGraphics();
			brush.setColor(Color.BLACK);
			for (var area : areas) {
				int left = (int) Math.floor(area.x() * picture.getWidth());
				int top = (int) Math.floor(area.y() * picture.getHeight());
				int right = (int) Math.ceil((area.x() + area.w()) * picture.getWidth());
				int bottom = (int) Math.ceil((area.y() + area.h()) * picture.getHeight());
				brush.fillRect(left, top, right - left, bottom - top);
			}
			brush.dispose();
			return jpeg(picture);
		} catch (IOException e) {
			throw new UncheckedIOException(e);
		}
	}

	/** Looks at the size only, so that a small file cannot unfold into an enormous picture. */
	private static boolean isReasonable(byte[] content) throws IOException {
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

	private static BufferedImage paint(byte[] content) throws IOException {
		var original = ImageIO.read(new ByteArrayInputStream(content));
		var turn = Turn.of(content);
		int width = turn.isSideways() ? original.getHeight() : original.getWidth();
		int height = turn.isSideways() ? original.getWidth() : original.getHeight();
		var picture = new BufferedImage(width, height, BufferedImage.TYPE_INT_RGB);
		var brush = picture.createGraphics();
		brush.transform(turn.upright(width, height));
		brush.drawImage(original, 0, 0, Color.BLACK, null);
		brush.dispose();
		return picture;
	}

	private static byte[] jpeg(BufferedImage picture) throws IOException {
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
