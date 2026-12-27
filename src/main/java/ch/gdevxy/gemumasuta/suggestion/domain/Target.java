package ch.gdevxy.gemumasuta.suggestion.domain;

import ch.gdevxy.gemumasuta.script.SessionId;
import java.util.UUID;

/**
 * The thing in a story that a change is about.
 *
 * @param session the one a scene belongs to, null for everything else
 * @param name what it is called, which for a secret is how it begins
 */
public record Target(Subject subject, UUID id, SessionId session, String name) {

	private static final int LONGEST_NAME = 80;

	static Target called(String name, Subject subject, UUID id, SessionId session) {
		return new Target(subject, id, session, name.length() > LONGEST_NAME ? name.substring(0, LONGEST_NAME).strip() + "..." : name);
	}

	/** Such as: the scene "The pier". */
	public String inWords() {
		return subject == Subject.STORY || name.isBlank() ? subject.words() : "%s \"%s\"".formatted(subject.words(), name);
	}
}
