package ch.gdevxy.gemumasuta.shared;

/** Also thrown when something exists but belongs to another game master, so its existence never leaks. */
public class NotFoundException extends RuntimeException {

	public NotFoundException(String what) {
		super(what + " not found");
	}
}
