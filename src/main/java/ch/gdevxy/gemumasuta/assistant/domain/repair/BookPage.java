package ch.gdevxy.gemumasuta.assistant.domain.repair;

import ch.gdevxy.gemumasuta.assistant.domain.Excerpts;
import ch.gdevxy.gemumasuta.assistant.domain.Excerpts.Excerpt;
import ch.gdevxy.gemumasuta.assistant.domain.Figures;
import ch.gdevxy.gemumasuta.assistant.domain.WriterUnavailableException;
import ch.gdevxy.gemumasuta.bookshelf.PageRef;
import java.util.List;
import java.util.Set;
import java.util.stream.Collectors;

/**
 * The passages that describe somebody, and what they can support.
 *
 * @param at where the description begins
 */
record BookPage(PageRef at, Set<String> figures) {

	/** What stands below the same heading belongs to it, also when the writer did not name it. */
	static BookPage of(Excerpts excerpts, List<String> handles) {
		var named = excerpts.at(handles);
		if (named.isEmpty()) {
			throw WriterUnavailableException.unusable();
		}
		var headings = named.stream().map(Excerpt::heading).filter(heading -> !heading.isBlank()).collect(Collectors.toSet());
		return new BookPage(named.getFirst().at(), excerpts.all().stream().filter(excerpt -> named.contains(excerpt) || headings.contains(excerpt.heading()))
				.flatMap(excerpt -> excerpt.figures().stream()).collect(Collectors.toSet()));
	}

	boolean supports(String text) {
		return figures.containsAll(Figures.in(text));
	}

	/** The text without sentences that have a number of their own. */
	String supported(String text) {
		return Sentences.kept(text, this::supports);
	}
}
