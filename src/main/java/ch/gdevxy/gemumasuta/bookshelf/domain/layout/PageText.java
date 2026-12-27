package ch.gdevxy.gemumasuta.bookshelf.domain.layout;

import java.util.List;

/**
 * @param printed the number on the paper, or null
 * @param path the headings that go on to the next page
 */
public record PageText(int number, String printed, List<PagePassage> passages, List<PlacedWord> words, List<Heading> path) {

	/** Half a word at the end of a line is the whole word here, and so is its other half. */
	public record PlacedWord(String text, Spot spot) {
	}

	/** For a page that cannot be read. */
	public static PageText unreadable(int number, List<Heading> path) {
		return new PageText(number, null, List.of(), List.of(), path);
	}

	public int letters() {
		return passages.stream().mapToInt(passage -> passage.heading().length() + passage.text().length()).sum();
	}
}
