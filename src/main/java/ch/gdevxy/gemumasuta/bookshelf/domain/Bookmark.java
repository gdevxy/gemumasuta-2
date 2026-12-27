package ch.gdevxy.gemumasuta.bookshelf.domain;

/** @param depth 0 for the outermost */
public record Bookmark(String title, int page, int depth) {
}
