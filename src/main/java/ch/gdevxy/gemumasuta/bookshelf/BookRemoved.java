package ch.gdevxy.gemumasuta.bookshelf;

import java.util.UUID;

/** Other contexts forget what they hold about this book when they hear this. */
public record BookRemoved(UUID bookId) {
}
