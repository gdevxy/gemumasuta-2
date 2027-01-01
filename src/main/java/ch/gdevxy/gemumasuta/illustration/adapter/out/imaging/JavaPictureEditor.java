package ch.gdevxy.gemumasuta.illustration.adapter.out.imaging;

import ch.gdevxy.gemumasuta.illustration.MapPictures.Area;
import ch.gdevxy.gemumasuta.illustration.domain.PictureEditor;
import ch.gdevxy.gemumasuta.shared.imaging.Jpegs;
import java.awt.Color;
import java.awt.image.BufferedImage;
import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.io.UncheckedIOException;
import java.util.List;
import java.util.Optional;
import javax.imageio.ImageIO;
import org.springframework.stereotype.Component;

@Component
class JavaPictureEditor implements PictureEditor {

	@Override
	public Optional<byte[]> redraw(byte[] content) {
		try {
			return Jpegs.canBeOpened(content) ? Optional.of(Jpegs.write(paint(content))) : Optional.empty();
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
			return Jpegs.write(picture);
		} catch (IOException e) {
			throw new UncheckedIOException(e);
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
}
