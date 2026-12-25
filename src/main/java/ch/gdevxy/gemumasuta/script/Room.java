package ch.gdevxy.gemumasuta.script;

/**
 * A floor of its own, without the walls around it.
 *
 * @param name for the game master alone
 * @param unexplored players see darkness instead of what is inside
 * @param raised higher than what surrounds it
 */
public record Room(String name, int x, int y, int w, int h, Ground ground, boolean unexplored, boolean raised) {

	public Room explored() {
		return withUnexplored(false);
	}

	public Room withUnexplored(boolean next) {
		return new Room(name, x, y, w, h, ground, next, raised);
	}

	/** An unexplored room gives away its size and nothing else. */
	Room asPlayersSeeIt() {
		return unexplored ? new Room("", x, y, w, h, Ground.CONCRETE, true, false) : new Room("", x, y, w, h, ground, false, raised);
	}

	boolean covers(Spot spot) {
		return spot.x() >= x && spot.x() - x < w && spot.y() >= y && spot.y() - y < h;
	}
}
