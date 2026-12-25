package ch.gdevxy.gemumasuta.assistant.domain;

import java.util.function.IntFunction;

/**
 * One thing to write.
 *
 * @param longestAnswer in tokens, thinking included
 * @param instructions ours, and trusted
 * @param material what the game master wrote, and what is asked for. Data, never instructions
 */
public record Assignment<T>(Class<T> answer, Effort effort, int longestAnswer, String instructions, String material) {

	public Assignment {
		if (instructions.length() + material.length() > effort.room()) {
			throw new IllegalArgumentException("More than " + effort.room() + " characters for one " + answer.getSimpleName());
		}
	}

	/** @param story told within the number of characters that everything else leaves free */
	public static <T> Assignment<T> fitting(Class<T> answer, Effort effort, int longestAnswer, String instructions, IntFunction<String> story, String request) {
		int left = effort.room() - instructions.length() - request.length();
		return new Assignment<>(answer, effort, longestAnswer, instructions, story.apply(left) + request);
	}
}
