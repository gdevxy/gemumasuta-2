package ch.gdevxy.gemumasuta.bookshelf.adapter.in.web;

import java.util.List;

record ShelfResponse(List<BookResponse> books, int most, long used, long room) {
}
