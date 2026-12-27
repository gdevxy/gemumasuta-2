package ch.gdevxy.gemumasuta.bookshelf.domain.layout;

import java.util.ArrayList;
import java.util.List;

/** In ten-thousandths of the page, from its top left corner. */
public record Spot(int x, int y, int width, int height) {

	private static final int WHOLE = 10_000;
	private static final int NEIGHBOUR = 120;

	static Spot of(Box box, float pageWidth, float pageHeight) {
		int left = part(box.left(), pageWidth);
		int top = part(box.top(), pageHeight);
		return new Spot(left, top, part(box.right(), pageWidth) - left, part(box.bottom(), pageHeight) - top);
	}

	/** @return the same places, with neighbours on one line as one */
	public static List<Spot> joined(List<Spot> spots) {
		var joined = new ArrayList<Spot>();
		for (var spot : spots) {
			if (!joined.isEmpty() && joined.getLast().isBefore(spot)) {
				joined.add(joined.removeLast().and(spot));
			} else {
				joined.add(spot);
			}
		}
		return joined;
	}

	private boolean isBefore(Spot next) {
		int gap = next.x - x - width;
		return Math.abs(next.y - y) < height / 2 && gap >= 0 && gap < NEIGHBOUR;
	}

	private Spot and(Spot next) {
		int top = Math.min(y, next.y);
		return new Spot(x, top, next.x + next.width - x, Math.max(y + height, next.y + next.height) - top);
	}

	private static int part(float at, float length) {
		return Math.clamp(Math.round(at / length * WHOLE), 0, WHOLE);
	}
}
