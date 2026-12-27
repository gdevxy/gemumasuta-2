package ch.gdevxy.gemumasuta.illustration.adapter.out.imaging;

import java.awt.geom.AffineTransform;
import java.nio.ByteBuffer;
import java.nio.ByteOrder;
import java.nio.charset.StandardCharsets;
import java.util.Arrays;

/**
 * How a camera was held. It stores what it sees, and leaves a note in the file that says how to turn it.
 *
 * @param orientation from 1 to 8, as in the Exif standard
 */
record Turn(int orientation) {

	private static final Turn NONE = new Turn(1);
	private static final byte[] EXIF = "Exif\0\0".getBytes(StandardCharsets.US_ASCII);
	private static final int NOTE = 0xFFE1;
	private static final int PICTURE_STARTS = 0xFFDA;
	private static final int ORIENTATION = 0x0112;

	/** @return no turn for a file without such a note, or with one that makes no sense */
	static Turn of(byte[] content) {
		try {
			return read(ByteBuffer.wrap(content));
		} catch (IndexOutOfBoundsException | IllegalArgumentException _) {
			return NONE;
		}
	}

	private static Turn read(ByteBuffer jpeg) {
		int at = 2;
		int marker = Short.toUnsignedInt(jpeg.getShort(at));
		while (marker > 0xFF00 && marker != PICTURE_STARTS) {
			int length = Short.toUnsignedInt(jpeg.getShort(at + 2));
			if (marker == NOTE && isExif(jpeg, at + 4)) {
				return fromExif(jpeg.slice(at + 4 + EXIF.length, length - 2 - EXIF.length));
			}
			at += 2 + length;
			marker = Short.toUnsignedInt(jpeg.getShort(at));
		}
		return NONE;
	}

	private static boolean isExif(ByteBuffer jpeg, int at) {
		var start = new byte[EXIF.length];
		jpeg.get(at, start);
		return Arrays.equals(start, EXIF);
	}

	private static Turn fromExif(ByteBuffer exif) {
		exif.order(exif.get(0) == 'I' ? ByteOrder.LITTLE_ENDIAN : ByteOrder.BIG_ENDIAN);
		int directory = exif.getInt(4);
		int entries = Short.toUnsignedInt(exif.getShort(directory));
		for (int entry = 0; entry < entries; entry++) {
			int at = directory + 2 + 12 * entry;
			if (exif.getShort(at) == ORIENTATION) {
				int orientation = Short.toUnsignedInt(exif.getShort(at + 8));
				return orientation >= 1 && orientation <= 8 ? new Turn(orientation) : NONE;
			}
		}
		return NONE;
	}

	boolean isSideways() {
		return orientation >= 5;
	}

	/**
	 * @param width of the picture once it is upright
	 * @param height of the picture once it is upright
	 */
	AffineTransform upright(int width, int height) {
		return switch (orientation) {
			case 2 -> new AffineTransform(-1, 0, 0, 1, width, 0);
			case 3 -> new AffineTransform(-1, 0, 0, -1, width, height);
			case 4 -> new AffineTransform(1, 0, 0, -1, 0, height);
			case 5 -> new AffineTransform(0, 1, 1, 0, 0, 0);
			case 6 -> new AffineTransform(0, 1, -1, 0, width, 0);
			case 7 -> new AffineTransform(0, -1, -1, 0, width, height);
			case 8 -> new AffineTransform(0, -1, 1, 0, 0, height);
			default -> new AffineTransform();
		};
	}
}
