package ch.gdevxy.gemumasuta.assistant.application;

import ch.gdevxy.gemumasuta.shared.InvalidInputException;

/** What the game master typed, checked before anything is spent on it. */
final class Request {

	private static final int LONGEST = 10_000;

	private Request() {
	}

	static String optional(String text) {
		if (text == null) {
			return "";
		}
		if (text.length() > LONGEST) {
			throw new InvalidInputException("That is too long to work with. Please keep it under " + LONGEST + " characters.");
		}
		return text.strip();
	}

	static String required(String text, String missing) {
		String request = optional(text);
		if (request.isBlank()) {
			throw new InvalidInputException(missing);
		}
		return request;
	}
}
