package ch.gdevxy.gemumasuta.provider;

/** What a game master has done with their own key. */
public enum Job {

	PAINTING("paint"),
	WRITING("write");

	private final String verb;

	Job(String verb) {
		this.verb = verb;
	}

	public String verb() {
		return verb;
	}
}
