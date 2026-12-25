package ch.gdevxy.gemumasuta.assistant.domain;

public class TooMuchAtOnceException extends RuntimeException {

	public TooMuchAtOnceException() {
		super("The assistant is already writing two things for you. Please wait until one of them is done.");
	}
}
