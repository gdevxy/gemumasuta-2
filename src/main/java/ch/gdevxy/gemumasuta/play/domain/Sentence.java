package ch.gdevxy.gemumasuta.play.domain;

/** The log reads as sentences, also when a game master leaves out the full stop. */
final class Sentence {

	private Sentence() {
	}

	static String of(String text) {
		return text.isEmpty() || ".!?\"'”’»…".indexOf(text.charAt(text.length() - 1)) >= 0 ? text : text + ".";
	}
}
