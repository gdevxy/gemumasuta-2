package ch.gdevxy.gemumasuta.bookshelf.domain;

import ch.gdevxy.gemumasuta.shared.InvalidInputException;

/** The SHA-256 of a whole file. Knowing it proves nothing. */
public record Fingerprint(String sha256) {

	public Fingerprint {
		if (sha256 == null || !sha256.matches("[0-9a-f]{64}")) {
			throw new InvalidInputException("This book could not be recognised. Choose the file again.");
		}
	}
}
