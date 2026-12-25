package ch.gdevxy.gemumasuta.play.domain;

record Square(int x, int y) {

	int distanceTo(Square other) {
		return Math.max(Math.abs(x - other.x), Math.abs(y - other.y));
	}
}
