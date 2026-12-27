package ch.gdevxy.gemumasuta.bookshelf.adapter.in.web;

import ch.gdevxy.gemumasuta.bookshelf.PassageKind;
import ch.gdevxy.gemumasuta.bookshelf.application.LookUp.Found;
import ch.gdevxy.gemumasuta.bookshelf.domain.BookText.Hit;
import ch.gdevxy.gemumasuta.bookshelf.domain.BookText.Piece;
import java.util.List;
import java.util.UUID;

record FoundResponse(List<PassageResponse> passages, boolean more, String meant, int reading) {

	static FoundResponse of(Found found) {
		return new FoundResponse(found.passages().stream().map(PassageResponse::of).toList(), found.more(), found.meant(), found.reading());
	}

	record PassageResponse(UUID id, UUID bookId, String book, int page, String printed, PassageKind kind, String heading, List<String> path, List<Piece> words) {

		static PassageResponse of(Hit hit) {
			return new PassageResponse(hit.id(), hit.at().bookId(), hit.at().book(), hit.at().page(), hit.at().printed(), hit.kind(), hit.heading(),
					hit.path(), hit.words());
		}
	}
}
