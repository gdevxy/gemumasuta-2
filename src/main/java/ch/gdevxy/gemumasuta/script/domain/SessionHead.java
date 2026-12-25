package ch.gdevxy.gemumasuta.script.domain;

import ch.gdevxy.gemumasuta.script.SessionView.Hour;
import java.util.List;

public record SessionHead(String title, String recap, String opening, List<Hour> timeline) {

	private static final int MOST_HOURS = 60;

	public SessionHead {
		title = Written.requiredLine("The title of the session", title);
		recap = Written.text("The recap", recap);
		opening = Written.text("The opening", opening);
		timeline = Written.list("Timeline", timeline, MOST_HOURS).stream()
				.map(hour -> new Hour(Written.line("A time in the timeline", hour.at()), Written.text("An event in the timeline", hour.what())))
				.toList();
	}
}
