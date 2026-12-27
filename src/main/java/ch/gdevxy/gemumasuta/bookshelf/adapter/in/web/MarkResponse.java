package ch.gdevxy.gemumasuta.bookshelf.adapter.in.web;

import ch.gdevxy.gemumasuta.bookshelf.domain.layout.Spot;

/** In parts of the page, from 0 to 1. */
record MarkResponse(double x, double y, double width, double height) {

	private static final double WHOLE = 10_000;

	static MarkResponse of(Spot spot) {
		return new MarkResponse(spot.x() / WHOLE, spot.y() / WHOLE, spot.width() / WHOLE, spot.height() / WHOLE);
	}
}
