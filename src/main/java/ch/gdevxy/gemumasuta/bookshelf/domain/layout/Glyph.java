package ch.gdevxy.gemumasuta.bookshelf.domain.layout;

/**
 * One letter as printed, or a few that are printed as one.
 *
 * @param left where it starts, and {@code baseline} the line it stands on, in points from the top left corner of the page
 * @param size of the font, as it is seen
 */
public record Glyph(String text, float left, float baseline, float width, float size, boolean bold) {

	float right() {
		return left + width;
	}

	boolean isBlank() {
		return text.isBlank();
	}
}
