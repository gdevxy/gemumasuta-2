package ch.gdevxy.gemumasuta.suggestion.domain;

/** What a suggestion is about. It may bring along more. */
public enum Kind {

	STORY, SESSION, SCENE, PERSON;

	/** Too much to hand in at once, so more may be added while it waits. */
	boolean grows() {
		return this == STORY || this == SESSION;
	}
}
