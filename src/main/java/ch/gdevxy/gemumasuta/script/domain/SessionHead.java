package ch.gdevxy.gemumasuta.script.domain;

import ch.gdevxy.gemumasuta.script.Hour;
import java.util.List;

public record SessionHead(String title, String recap, String opening, List<Hour> timeline) {

	private static final int MOST_HOURS = 60;

	/** Checks what the game master wrote. What was stored before is not checked again. */
	public static SessionHead written(String title, String recap, String opening, List<Hour> timeline) {
		return new SessionHead(Written.requiredLine("The title of the session", title), Written.text("The recap", recap),
				Written.text("The opening", opening), Written.list("Timeline", timeline, MOST_HOURS).stream()
						.map(hour -> new Hour(Written.line("A time in the timeline", hour.at()), Written.text("An event in the timeline", hour.what())))
						.toList());
	}
}
