package ch.gdevxy.gemumasuta.assistant;

import ch.gdevxy.gemumasuta.assistant.domain.Excerpts;
import ch.gdevxy.gemumasuta.bookshelf.PageRef;
import ch.gdevxy.gemumasuta.bookshelf.PassageKind;
import ch.gdevxy.gemumasuta.bookshelf.PassageView;
import java.util.List;
import java.util.UUID;

/** Invented passages of an invented book. The number of the page is the place in the list, from 1. */
public final class Passages {

	public static final UUID BOOK = new UUID(0, 77);

	private Passages() {
	}

	public static PageRef page(int number) {
		return new PageRef(BOOK, "Kettles", number, "p" + number);
	}

	public static PassageView passage(int page, String heading, String text) {
		return new PassageView(UUID.randomUUID(), page(page), PassageKind.TEXT, heading, List.of(), text, List.of());
	}

	public static Excerpts excerpts(PassageView... passages) {
		return Excerpts.of(List.of(passages), Excerpts.MOST_WORDS);
	}
}
