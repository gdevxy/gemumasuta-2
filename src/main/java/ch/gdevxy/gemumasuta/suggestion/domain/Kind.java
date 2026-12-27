package ch.gdevxy.gemumasuta.suggestion.domain;

/** What a suggestion is about. All but CHANGES bring something new, and may bring along more. */
public enum Kind {

	STORY, SESSION, SCENE, PERSON, CHANGES;

	/** Too much to hand in at once, so more may be added while it waits. */
	boolean grows() {
		return this == STORY || this == SESSION;
	}
}
