package ch.gdevxy.gemumasuta.suggestion.domain;

/** What a change can be about, in the words that explain a refusal. */
public enum Subject {

	STORY("the story", "read_story"), PERSON("the person", "read_story"), SECRET("the secret", "read_story"),
	SESSION("the session", "read_session"), SCENE("the scene", "read_session");

	private final String words;
	private final String readWith;

	Subject(String words, String readWith) {
		this.words = words;
		this.readWith = readWith;
	}

	String words() {
		return words;
	}

	/** The tool that tells an assistant what it says. */
	String readWith() {
		return readWith;
	}
}
