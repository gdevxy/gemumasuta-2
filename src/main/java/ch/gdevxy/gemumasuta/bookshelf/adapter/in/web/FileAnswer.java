package ch.gdevxy.gemumasuta.bookshelf.adapter.in.web;

import ch.gdevxy.gemumasuta.bookshelf.adapter.in.web.ByteRange.UnsatisfiableException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import java.io.InputStream;
import java.nio.charset.StandardCharsets;
import java.util.Arrays;
import org.springframework.http.ContentDisposition;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpMethod;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;

/** A book, or the part of it that a reader asks for. The browser may keep it, but asks each time whether it still may show it. */
final class FileAnswer {

	private static final int BUFFER = 64 * 1024;

	private final String tag;
	private final long size;
	private final String title;

	FileAnswer(String sha256, long size, String title) {
		this.tag = "\"" + sha256 + "\"";
		this.size = size;
		this.title = title;
	}

	@FunctionalInterface
	interface Source {

		InputStream open(long from, long length) throws IOException;
	}

	void write(HttpServletRequest request, HttpServletResponse response, Source source) throws IOException {
		response.setHeader(HttpHeaders.ETAG, tag);
		response.setHeader(HttpHeaders.CACHE_CONTROL, "private, no-cache, no-transform");
		response.setHeader(HttpHeaders.ACCEPT_RANGES, "bytes");
		response.setHeader("X-Content-Type-Options", "nosniff");
		if (isKnown(request.getHeader(HttpHeaders.IF_NONE_MATCH))) {
			response.setStatus(HttpStatus.NOT_MODIFIED.value());
			return;
		}
		try {
			var range = ByteRange.of(isStillTheSame(request) ? request.getHeader(HttpHeaders.RANGE) : null, size);
			range.ifPresent(part -> {
				response.setStatus(HttpStatus.PARTIAL_CONTENT.value());
				response.setHeader(HttpHeaders.CONTENT_RANGE, "bytes %d-%d/%d".formatted(part.from(), part.from() + part.length() - 1, size));
			});
			send(range.orElse(new ByteRange(0, size)), request, response, source);
		} catch (UnsatisfiableException _) {
			response.setStatus(HttpStatus.REQUESTED_RANGE_NOT_SATISFIABLE.value());
			response.setHeader(HttpHeaders.CONTENT_RANGE, "bytes */" + size);
		}
	}

	private void send(ByteRange part, HttpServletRequest request, HttpServletResponse response, Source source) throws IOException {
		response.setContentType(MediaType.APPLICATION_PDF_VALUE);
		response.setHeader(HttpHeaders.CONTENT_DISPOSITION, ContentDisposition.inline().filename(title + ".pdf", StandardCharsets.UTF_8).build().toString());
		response.setContentLengthLong(part.length());
		if (HttpMethod.HEAD.matches(request.getMethod())) {
			return;
		}
		try (var content = source.open(part.from(), part.length())) {
			var buffer = new byte[BUFFER];
			for (int count = content.read(buffer); count >= 0; count = content.read(buffer)) {
				response.getOutputStream().write(buffer, 0, count);
			}
		}
	}

	private boolean isKnown(String tags) {
		return tags != null && Arrays.stream(tags.split(",")).map(String::strip).anyMatch(known -> known.equals("*") || known.equals(tag) || known.equals("W/" + tag));
	}

	/** Somebody who has a part of another version needs the whole file. */
	private boolean isStillTheSame(HttpServletRequest request) {
		var known = request.getHeader(HttpHeaders.IF_RANGE);
		return known == null || known.strip().equals(tag);
	}
}
