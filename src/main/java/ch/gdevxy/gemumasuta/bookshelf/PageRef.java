package ch.gdevxy.gemumasuta.bookshelf;

import java.util.UUID;

/**
 * Where something stands.
 *
 * @param book its title, as its owner calls it
 * @param page in the file, from 1
 * @param printed the number on the paper, or null
 */
public record PageRef(UUID bookId, String book, int page, String printed) {
}
