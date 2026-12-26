package ch.gdevxy.gemumasuta.identity.domain;

/** An assistant that waits for a game master to let it in. {@code host} is where access will be sent to. */
public record Question(String assistant, String host) {

	private static final String CLAUDE_HOST = "claude.ai";

	public Question {
		assistant = nameOf(assistant, host);
	}

	/** Any program there can call itself anything. */
	public boolean onThisComputer() {
		return !CLAUDE_HOST.equals(host);
	}

	/** Anybody can register under any name, but only Claude receives what is sent to its host. */
	static String nameOf(String assistant, String host) {
		return CLAUDE_HOST.equals(host) ? "Claude" : assistant;
	}
}
