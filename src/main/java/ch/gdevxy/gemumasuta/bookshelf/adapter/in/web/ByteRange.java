package ch.gdevxy.gemumasuta.bookshelf.adapter.in.web;

import java.util.Optional;
import java.util.regex.Pattern;

/** @param length never 0 */
record ByteRange(long from, long length) {

	private static final Pattern ONE_RANGE = Pattern.compile("bytes=\\s*(\\d{0,18})\\s*-\\s*(\\d{0,18})\\s*");

	static final class UnsatisfiableException extends Exception {
	}

	/** @return nothing when the whole file is the answer, also for what is no range or several */
	static Optional<ByteRange> of(String header, long size) throws UnsatisfiableException {
		var range = header == null ? null : ONE_RANGE.matcher(header);
		if (range == null || !range.matches() || range.group(1).isEmpty() && range.group(2).isEmpty()) {
			return Optional.empty();
		}
		if (range.group(1).isEmpty()) {
			long last = Math.min(size, Long.parseLong(range.group(2)));
			if (last == 0) {
				throw new UnsatisfiableException();
			}
			return Optional.of(new ByteRange(size - last, last));
		}
		long from = Long.parseLong(range.group(1));
		if (from >= size) {
			throw new UnsatisfiableException();
		}
		long to = range.group(2).isEmpty() ? size - 1 : Long.parseLong(range.group(2));
		return to < from ? Optional.empty() : Optional.of(new ByteRange(from, Math.min(to, size - 1) - from + 1));
	}
}
