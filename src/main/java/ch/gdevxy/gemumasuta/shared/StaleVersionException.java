package ch.gdevxy.gemumasuta.shared;

public class StaleVersionException extends RuntimeException {

	public StaleVersionException(String what) {
		super(what + " was changed somewhere else");
	}
}
