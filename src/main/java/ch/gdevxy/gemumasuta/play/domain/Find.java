package ch.gdevxy.gemumasuta.play.domain;

import ch.gdevxy.gemumasuta.bookshelf.Bookshelf.Place;
import ch.gdevxy.gemumasuta.shared.Inputs;
import java.util.UUID;

/**
 * Something there to be taken.
 *
 * @param page where a book describes it, null when it is made up
 * @param kept true when they took it
 */
public record Find(UUID id, String name, String amount, String about, Place page, boolean kept) {

	private static final int LONGEST_NAME = 200;
	private static final int LONGEST_TEXT = 1_000;

	/** Checks what the game master wrote. Nobody has taken it yet. */
	public static Find written(String name, String amount, String about, Place page) {
		return new Find(UUID.randomUUID(), Inputs.requiredText("The name of what is there", name, LONGEST_NAME),
				Inputs.text("How much of it", amount, LONGEST_NAME), Inputs.text("What it is", about, LONGEST_TEXT), page, false);
	}

	Find keep() {
		return new Find(id, name, amount, about, page, true);
	}

	Find withoutPage() {
		return new Find(id, name, amount, about, null, kept);
	}

	String asItHappened() {
		return "They took: " + name + (amount.isEmpty() ? "" : " (" + amount + ")");
	}
}
