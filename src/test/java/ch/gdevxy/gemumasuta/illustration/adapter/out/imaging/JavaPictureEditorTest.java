package ch.gdevxy.gemumasuta.illustration.adapter.out.imaging;

import static org.assertj.core.api.Assertions.assertThat;

import java.awt.Color;
import java.awt.image.BufferedImage;
import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.nio.ByteBuffer;
import java.nio.ByteOrder;
import java.nio.charset.StandardCharsets;
import java.util.Arrays;
import java.util.List;
import java.util.Map;
import javax.imageio.ImageIO;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.junit.jupiter.params.provider.ValueSource;

class JavaPictureEditorTest {

	private static final Map<Character, Color> COLOURS = Map.of('R', Color.RED, 'G', Color.GREEN, 'B', Color.BLUE, 'W', Color.WHITE);
	private static final String UPRIGHT = "RGBW";

	private final JavaPictureEditor editor = new JavaPictureEditor();

	/** The corners are read like a text: top left, top right, bottom left, bottom right. */
	@ParameterizedTest
	@CsvSource({"1, RGBW, 40, 64", "2, GRWB, 40, 64", "3, WBGR, 40, 64", "4, BWRG, 40, 64", "5, RBGW, 64, 40", "6, GWRB, 64, 40", "7, WGBR, 64, 40", "8, BRWG, 64, 40"})
	void a_photo_is_turned_the_way_it_was_taken(int orientation, String stored, int width, int height) throws IOException {
		for (var order : List.of(ByteOrder.BIG_ENDIAN, ByteOrder.LITTLE_ENDIAN)) {
			var redrawn = open(editor.redraw(withNote(photo(stored, width, height), note(orientation, order))).orElseThrow());

			assertThat(List.of(redrawn.getWidth(), redrawn.getHeight())).containsExactly(40, 64);
			assertThat(cornersOf(redrawn)).isEqualTo(UPRIGHT);
		}
	}

	@ParameterizedTest
	@ValueSource(ints = {0, 9, 65_535})
	void a_note_that_makes_no_sense_changes_nothing(int orientation) throws IOException {
		var redrawn = open(editor.redraw(withNote(photo(UPRIGHT, 40, 64), note(orientation, ByteOrder.BIG_ENDIAN))).orElseThrow());

		assertThat(cornersOf(redrawn)).isEqualTo(UPRIGHT);
	}

	@Test
	void a_note_that_is_cut_off_changes_nothing() throws IOException {
		var whole = note(6, ByteOrder.BIG_ENDIAN);
		for (int length = 0; length < whole.length; length++) {
			var redrawn = open(editor.redraw(withNote(photo(UPRIGHT, 40, 64), Arrays.copyOf(whole, length))).orElseThrow());

			assertThat(redrawn.getWidth()).as("a note of %d bytes", length).isIn(40, 64);
		}
	}

	@Test
	void a_photo_without_a_note_stays_as_it_is() throws IOException {
		assertThat(cornersOf(open(editor.redraw(photo(UPRIGHT, 40, 64)).orElseThrow()))).isEqualTo(UPRIGHT);
	}

	private static byte[] photo(String corners, int width, int height) throws IOException {
		var image = new BufferedImage(width, height, BufferedImage.TYPE_INT_RGB);
		var brush = image.createGraphics();
		for (int corner = 0; corner < 4; corner++) {
			brush.setColor(COLOURS.get(corners.charAt(corner)));
			brush.fillRect(corner % 2 * width / 2, corner / 2 * height / 2, width / 2, height / 2);
		}
		brush.dispose();
		var content = new ByteArrayOutputStream();
		ImageIO.write(image, "jpeg", content);
		return content.toByteArray();
	}

	private static byte[] note(int orientation, ByteOrder order) {
		return ByteBuffer.allocate(32).put("Exif\0\0".getBytes(StandardCharsets.US_ASCII))
				.put((order == ByteOrder.BIG_ENDIAN ? "MM" : "II").getBytes(StandardCharsets.US_ASCII)).order(order)
				.putShort((short) 42).putInt(8)
				.putShort((short) 1).putShort((short) 0x0112).putShort((short) 3).putInt(1).putShort((short) orientation).putShort((short) 0)
				.putInt(0).array();
	}

	/** Behind the first two bytes, where cameras put it. */
	private static byte[] withNote(byte[] photo, byte[] note) {
		return ByteBuffer.allocate(photo.length + note.length + 4)
				.put(photo, 0, 2)
				.putShort((short) 0xFFE1).putShort((short) (note.length + 2)).put(note)
				.put(photo, 2, photo.length - 2).array();
	}

	private static BufferedImage open(byte[] picture) throws IOException {
		return ImageIO.read(new ByteArrayInputStream(picture));
	}

	private static String cornersOf(BufferedImage image) {
		var corners = new StringBuilder();
		for (int corner = 0; corner < 4; corner++) {
			int x = image.getWidth() / 4 + corner % 2 * image.getWidth() / 2;
			int y = image.getHeight() / 4 + corner / 2 * image.getHeight() / 2;
			corners.append(closest(new Color(image.getRGB(x, y))));
		}
		return corners.toString();
	}

	private static char closest(Color seen) {
		return COLOURS.entrySet().stream().filter(known -> distance(known.getValue(), seen) < 60).map(Map.Entry::getKey).findFirst().orElse('?');
	}

	private static int distance(Color one, Color other) {
		return Math.abs(one.getRed() - other.getRed()) + Math.abs(one.getGreen() - other.getGreen()) + Math.abs(one.getBlue() - other.getBlue());
	}
}
