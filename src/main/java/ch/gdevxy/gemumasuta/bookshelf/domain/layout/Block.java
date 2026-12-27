package ch.gdevxy.gemumasuta.bookshelf.domain.layout;

import java.util.List;
import java.util.stream.Collectors;

/** What a page is made of, in the order in which it is read. */
sealed interface Block {

	Box box();

	String text();

	/** @param enlarged false when only its weight sets it apart from the text */
	record Title(Heading heading, boolean enlarged, Box box) implements Block {

		@Override
		public String text() {
			return heading.text();
		}
	}

	record Paragraph(String text, Box box) implements Block {
	}

	record Grid(List<List<String>> rows, Box box) implements Block {

		@Override
		public String text() {
			return rows.stream().map(row -> String.join(" | ", row)).collect(Collectors.joining("\n"));
		}
	}
}
