package ch.gdevxy.gemumasuta.assistant.application;

import ch.gdevxy.gemumasuta.assistant.domain.Drafts.Answer;
import ch.gdevxy.gemumasuta.shared.InvalidInputException;
import java.util.List;

/** What the game master typed, checked before anything is spent on it. */
final class Request {

	private static final int LONGEST = 10_000;
	/** As much as an evening can keep. */
	private static final int LONGEST_AT_THE_TABLE = 1_000;
	private static final int LONGEST_NAME = 200;
	private static final int MOST_ANSWERS = 10;
	private static final int LONGEST_QUESTION = 500;
	private static final int LONGEST_ANSWER = 1_000;
	private static final int MOST_MOVES = 20;
	private static final int LONGEST_MOVE = 2_000;

	private Request() {
	}

	static String optional(String text) {
		return limited(text, LONGEST);
	}

	static String required(String text, String missing) {
		return present(optional(text), missing);
	}

	static String atTheTable(String text, String missing) {
		return present(limited(text, LONGEST_AT_THE_TABLE), missing);
	}

	static String wish(String text) {
		return limited(text, LONGEST_AT_THE_TABLE);
	}

	static String question(String text) {
		return present(limited(text, LONGEST_QUESTION), "Ask something about the rules. A few words are enough.");
	}

	static String name(String text) {
		return limited(text, LONGEST_NAME);
	}

	static List<Answer> answers(List<Answer> answers) {
		return limited(answers, MOST_ANSWERS).stream()
				.map(answer -> new Answer(limited(answer.question(), LONGEST_QUESTION), limited(answer.answer(), LONGEST_ANSWER)))
				.filter(answer -> !answer.answer().isBlank()).toList();
	}

	static List<String> moves(List<String> moves) {
		return limited(moves, MOST_MOVES).stream().map(move -> limited(move, LONGEST_MOVE)).filter(move -> !move.isBlank()).toList();
	}

	private static String limited(String text, int longest) {
		if (text == null) {
			return "";
		}
		if (text.length() > longest) {
			throw new InvalidInputException("That is too long to work with. Please keep it under " + longest + " characters.");
		}
		return text.strip();
	}

	private static <T> List<T> limited(List<T> list, int most) {
		if (list.size() > most) {
			throw new InvalidInputException("That is too much to work with. " + most + " at a time is the most.");
		}
		return list;
	}

	private static String present(String request, String missing) {
		if (request.isBlank()) {
			throw new InvalidInputException(missing);
		}
		return request;
	}
}
