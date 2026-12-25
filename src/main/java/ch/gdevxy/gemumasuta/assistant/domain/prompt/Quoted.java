package ch.gdevxy.gemumasuta.assistant.domain.prompt;

/** Keeps what a game master typed from closing the block it is quoted in. */
final class Quoted {

	private Quoted() {
	}

	static String safe(String text) {
		return text == null ? "" : text.replaceAll("<(?=[/!a-zA-Z])", "\u2039").strip();
	}

	static String block(String name, String text) {
		return "<" + name + ">\n" + safe(text) + "\n</" + name + ">\n";
	}
}
