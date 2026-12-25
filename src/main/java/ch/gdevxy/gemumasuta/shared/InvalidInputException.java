package ch.gdevxy.gemumasuta.shared;

/** A domain rule was broken. The message is shown to the game master, so write it for them. */
public class InvalidInputException extends RuntimeException {

	public InvalidInputException(String message) {
		super(message);
	}
}
