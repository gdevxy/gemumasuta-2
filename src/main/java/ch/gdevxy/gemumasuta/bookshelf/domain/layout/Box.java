package ch.gdevxy.gemumasuta.bookshelf.domain.layout;

import java.util.Collection;

/** Measured in points, from the top left corner of the page as it is seen. */
public record Box(float left, float top, float right, float bottom) {

	static Box around(Collection<Box> boxes) {
		return boxes.stream().reduce(Box::and).orElseThrow();
	}

	Box and(Box other) {
		return new Box(Math.min(left, other.left), Math.min(top, other.top), Math.max(right, other.right), Math.max(bottom, other.bottom));
	}

	float width() {
		return right - left;
	}

	float height() {
		return bottom - top;
	}
}
