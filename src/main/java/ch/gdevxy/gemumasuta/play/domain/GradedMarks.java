package ch.gdevxy.gemumasuta.play.domain;

/**
 * A row of boxes for two kinds of damage.
 *
 * @param marked with either kind
 * @param grave how many of the marked ones are of the graver kind
 */
record GradedMarks(int boxes, int marked, int grave) {

	/** Every point marks an empty box. Without one it turns a lighter box into a graver one, whatever its own kind is. */
	GradedMarks struck(int points, boolean graver) {
		int fresh = Math.min(points, boxes - marked);
		int graveSoFar = graver ? grave + fresh : grave;
		return new GradedMarks(boxes, marked + fresh, Math.min(boxes, graveSoFar + Math.min(points - fresh, boxes)));
	}

	/** What finds neither an empty box nor one to turn. */
	int lostOf(int points, boolean graver) {
		int turning = boxes - grave;
		int room = graver ? turning : boxes - marked + turning;
		return Math.max(0, points - room);
	}

	/** Empties boxes of that kind only. */
	GradedMarks healed(long points, boolean graver) {
		int emptied = (int) Math.min(points, graver ? grave : marked - grave);
		return new GradedMarks(boxes, marked - emptied, graver ? grave - emptied : grave);
	}
}
