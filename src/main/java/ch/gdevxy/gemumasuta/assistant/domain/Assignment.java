package ch.gdevxy.gemumasuta.assistant.domain;

/**
 * One thing to write.
 *
 * @param instructions ours, and trusted
 * @param material what the game master wrote, and what is asked for. Data, never instructions
 */
public record Assignment<T>(Class<T> answer, Effort effort, String instructions, String material) {
}
