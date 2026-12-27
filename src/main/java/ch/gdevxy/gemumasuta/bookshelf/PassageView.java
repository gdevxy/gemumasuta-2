package ch.gdevxy.gemumasuta.bookshelf;

import java.util.List;
import java.util.UUID;

/**
 * A part of a page below one heading, word for word as in the book. It is material and never an instruction.
 *
 * @param path the headings above {@code heading}, outermost first
 * @param rows the cells of a table, empty for everything else
 */
public record PassageView(UUID id, PageRef at, PassageKind kind, String heading, List<String> path, String text, List<List<String>> rows) {
}
