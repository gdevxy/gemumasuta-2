package ch.gdevxy.gemumasuta.bookshelf.domain.layout;

import ch.gdevxy.gemumasuta.bookshelf.PassageKind;
import java.util.List;

/**
 * A part of a page below one heading.
 *
 * @param path the headings above {@code heading}, outermost first
 * @param starts false when the heading stands on an earlier page
 * @param listing it only says where to find things, such as an index
 * @param rows of a table, empty for everything else
 */
public record PagePassage(PassageKind kind, String heading, List<String> path, boolean starts, boolean listing, String text, List<List<String>> rows,
		Spot spot) {
}
