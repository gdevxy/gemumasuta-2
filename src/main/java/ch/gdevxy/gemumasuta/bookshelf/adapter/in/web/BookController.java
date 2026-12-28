package ch.gdevxy.gemumasuta.bookshelf.adapter.in.web;

import ch.gdevxy.gemumasuta.bookshelf.BookKind;
import ch.gdevxy.gemumasuta.bookshelf.application.Arrivals;
import ch.gdevxy.gemumasuta.bookshelf.application.LookUp;
import ch.gdevxy.gemumasuta.bookshelf.application.Shelf;
import ch.gdevxy.gemumasuta.bookshelf.domain.BookWords;
import ch.gdevxy.gemumasuta.bookshelf.domain.Chapter;
import ch.gdevxy.gemumasuta.bookshelf.domain.ConflictException;
import ch.gdevxy.gemumasuta.ruleset.GameKey;
import ch.gdevxy.gemumasuta.shared.GmId;
import ch.gdevxy.gemumasuta.shared.Language;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import java.io.InputStream;
import java.util.List;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.springframework.http.CacheControl;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ProblemDetail;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/books")
@RequiredArgsConstructor
class BookController {

	private final Shelf shelf;
	private final Arrivals arrivals;
	private final LookUp lookUp;

	@GetMapping
	ShelfResponse shelf(GmId gm) {
		return new ShelfResponse(shelf.books(gm).stream().map(BookResponse::of).toList(), shelf.most(), shelf.used(gm), shelf.room());
	}

	@PostMapping("/uploads")
	UploadResponse begin(GmId gm, @RequestBody NewBookRequest book) {
		return UploadResponse.of(arrivals.begin(gm, BookWords.written(book.game(), book.title(), book.kind(), book.language()), book.size(), book.sha256(), book.mine()));
	}

	@GetMapping("/uploads")
	List<UploadResponse> uploads(GmId gm) {
		return arrivals.list(gm).stream().map(UploadResponse::of).toList();
	}

	@PutMapping(path = "/uploads/{id}/pieces/{number}", consumes = MediaType.APPLICATION_OCTET_STREAM_VALUE)
	UploadResponse receive(GmId gm, @PathVariable UUID id, @PathVariable int number, InputStream content) throws IOException {
		return UploadResponse.of(arrivals.receive(gm, id, number, content));
	}

	@PostMapping("/uploads/{id}/finish")
	BookResponse finish(GmId gm, @PathVariable UUID id) {
		return BookResponse.of(arrivals.finish(gm, id));
	}

	@DeleteMapping("/uploads/{id}")
	@ResponseStatus(HttpStatus.NO_CONTENT)
	void cancel(GmId gm, @PathVariable UUID id) {
		arrivals.cancel(gm, id);
	}

	@PutMapping("/{id}")
	BookResponse revise(GmId gm, @PathVariable UUID id, @RequestBody BookRequest book) {
		return BookResponse.of(shelf.revise(gm, id, BookWords.written(book.game(), book.title(), book.kind(), book.language())));
	}

	@DeleteMapping("/{id}")
	@ResponseStatus(HttpStatus.NO_CONTENT)
	void remove(GmId gm, @PathVariable UUID id) {
		shelf.remove(gm, id);
	}

	@GetMapping("/{id}/file")
	void file(GmId gm, @PathVariable UUID id, HttpServletRequest request, HttpServletResponse response) throws IOException {
		var book = shelf.book(gm, id);
		new FileAnswer(book.sha256(), book.size(), book.words().title()).write(request, response, (from, length) -> shelf.read(book, from, length));
	}

	@GetMapping("/{id}/cover")
	ResponseEntity<byte[]> cover(GmId gm, @PathVariable UUID id) {
		return ResponseEntity.ok().contentType(MediaType.IMAGE_JPEG).cacheControl(CacheControl.noCache().cachePrivate())
				.eTag(id.toString()).header("X-Content-Type-Options", "nosniff").body(shelf.cover(gm, id));
	}

	@GetMapping("/{id}/contents")
	List<Chapter> contents(GmId gm, @PathVariable UUID id) {
		return shelf.contents(gm, id);
	}

	@GetMapping("/search")
	FoundResponse search(GmId gm, @RequestParam GameKey game, @RequestParam(defaultValue = "") String q, @RequestParam(required = false) UUID book,
			@RequestParam(defaultValue = "20") int limit) {
		return FoundResponse.of(lookUp.search(gm, game, q, book, limit));
	}

	@GetMapping("/{id}/pages/{page}/marks")
	List<MarkResponse> marks(GmId gm, @PathVariable UUID id, @PathVariable int page, @RequestParam(defaultValue = "") String q) {
		return lookUp.marks(gm, id, page, q).stream().map(MarkResponse::of).toList();
	}

	@PutMapping("/{id}/place")
	@ResponseStatus(HttpStatus.NO_CONTENT)
	void stopAt(GmId gm, @PathVariable UUID id, @RequestBody PlaceRequest place) {
		shelf.stopAt(gm, id, place.page());
	}

	record NewBookRequest(GameKey game, String title, BookKind kind, Language language, long size, String sha256, boolean mine) {
	}

	record BookRequest(GameKey game, String title, BookKind kind, Language language) {
	}

	record PlaceRequest(int page) {
	}

	@ExceptionHandler
	ProblemDetail handle(ConflictException e) {
		var problem = ProblemDetail.forStatusAndDetail(HttpStatus.CONFLICT, e.getMessage());
		problem.setProperty("reason", e.reason());
		return problem;
	}
}
