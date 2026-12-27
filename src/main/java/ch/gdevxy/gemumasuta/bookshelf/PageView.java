package ch.gdevxy.gemumasuta.bookshelf;

import java.util.List;

/** @param passages from top to bottom. Empty when nothing on the page could be read */
public record PageView(PageRef at, List<PassageView> passages) {
}
