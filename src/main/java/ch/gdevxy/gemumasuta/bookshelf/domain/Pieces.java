package ch.gdevxy.gemumasuta.bookshelf.domain;

import ch.gdevxy.gemumasuta.shared.InvalidInputException;
import java.util.List;
import java.util.stream.IntStream;

/** How a file is cut. A request may have 10 MB, and the storage wants at least 5 MB in all pieces but the last. */
public record Pieces(long size) {

	public static final int PIECE_SIZE = 8 * 1024 * 1024;
	public static final long LARGEST_BOOK = 300L * 1024 * 1024;

	public Pieces {
		if (size <= 0) {
			throw new InvalidInputException("This file is empty. Choose another one.");
		}
		if (size > LARGEST_BOOK) {
			throw new InvalidInputException("This book is too large. 300 MB is the most.");
		}
	}

	public int count() {
		return Math.toIntExact((size + PIECE_SIZE - 1) / PIECE_SIZE);
	}

	public long start(int number) {
		return (long) number * PIECE_SIZE;
	}

	public int length(int number) {
		if (number < 0 || number >= count()) {
			throw new InvalidInputException("This part does not belong to the book. Choose the file again.");
		}
		return (int) Math.min(PIECE_SIZE, size - start(number));
	}

	public List<Integer> all() {
		return IntStream.range(0, count()).boxed().toList();
	}
}
