package ch.gdevxy.gemumasuta.bookshelf.adapter.in.web;

import ch.gdevxy.gemumasuta.bookshelf.BookKind;
import ch.gdevxy.gemumasuta.bookshelf.domain.Pieces;
import ch.gdevxy.gemumasuta.bookshelf.domain.Upload;
import ch.gdevxy.gemumasuta.ruleset.GameKey;
import ch.gdevxy.gemumasuta.shared.Language;
import java.time.Instant;
import java.util.List;
import java.util.UUID;

record UploadResponse(UUID id, GameKey game, String title, BookKind kind, Language language, long size, String sha256, int pieceSize, List<Integer> wanted,
		Instant since) {

	static UploadResponse of(Upload upload) {
		return new UploadResponse(upload.id(), upload.words().game(), upload.words().title(), upload.words().kind(), upload.words().language(),
				upload.pieces().size(), upload.fingerprint().sha256(), Pieces.PIECE_SIZE, upload.wanted(), upload.since());
	}
}
