package ch.gdevxy.gemumasuta.bookshelf.domain;

/** It cannot be done as things are now. The message is shown to the game master. */
public class ConflictException extends RuntimeException {

	/** For whoever has to decide what to do next. */
	public enum Reason { ALREADY_THERE, PIECES_MISSING, BEING_FINISHED }

	private final Reason reason;

	private ConflictException(Reason reason, String message) {
		super(message);
		this.reason = reason;
	}

	public Reason reason() {
		return reason;
	}

	public static ConflictException alreadyThere() {
		return new ConflictException(Reason.ALREADY_THERE, "This book is on your shelf already.");
	}

	public static ConflictException piecesMissing() {
		return new ConflictException(Reason.PIECES_MISSING, "Parts of this book have not arrived yet. Go on with the upload.");
	}

	public static ConflictException beingFinished() {
		return new ConflictException(Reason.BEING_FINISHED, "This book is being put on your shelf. Wait a moment.");
	}
}
