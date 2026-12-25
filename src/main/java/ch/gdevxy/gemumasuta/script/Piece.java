package ch.gdevxy.gemumasuta.script;

public record Piece(PieceKind kind, int x, int y, int w, int h) {

	boolean covers(Spot spot) {
		return spot.x() >= x && spot.x() - x < w && spot.y() >= y && spot.y() - y < h;
	}
}
