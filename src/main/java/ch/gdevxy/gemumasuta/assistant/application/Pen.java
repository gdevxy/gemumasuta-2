package ch.gdevxy.gemumasuta.assistant.application;

import ch.gdevxy.gemumasuta.assistant.domain.Assignment;
import ch.gdevxy.gemumasuta.assistant.domain.Writer;
import ch.gdevxy.gemumasuta.assistant.domain.WriterUnavailableException;
import java.util.Optional;
import java.util.concurrent.atomic.AtomicInteger;
import java.util.function.Function;
import lombok.RequiredArgsConstructor;

/** The writer as one request uses it: every call counts, and a call that went wrong is repeated at most once. */
@RequiredArgsConstructor
class Pen {

	static final int MOST_ATTEMPTS = 2;

	private final Writer writer;
	private final int reserved;
	private final boolean mayDoMore;
	private final AtomicInteger charged = new AtomicInteger();

	<T, R> R write(Assignment<T> assignment, Function<T, R> repair) {
		try {
			return attempt(assignment, repair);
		} catch (WriterUnavailableException e) {
			if (!e.worthRepeating() || charged.get() >= reserved) {
				throw e;
			}
			return attempt(assignment, repair);
		}
	}

	/** Whether the day has room for calls that the work can do without. */
	boolean mayDoMore() {
		return mayDoMore;
	}

	<T, R> R writeOnce(Assignment<T> assignment, Function<T, R> repair) {
		return attempt(assignment, repair);
	}

	/**
	 * For what helps but is not needed. Nothing is repeated, and nothing goes wrong.
	 *
	 * @param repair answers null for what is of no use
	 */
	<T, R> Optional<R> tryOnce(Assignment<T> assignment, Function<T, R> repair) {
		try {
			return mayDoMore ? Optional.ofNullable(attempt(assignment, repair)) : Optional.empty();
		} catch (WriterUnavailableException _) {
			return Optional.empty();
		}
	}

	private <T, R> R attempt(Assignment<T> assignment, Function<T, R> repair) {
		charged.incrementAndGet();
		T answer;
		try {
			answer = writer.write(assignment);
		} catch (WriterUnavailableException e) {
			if (!e.charged()) {
				charged.decrementAndGet();
			}
			throw e;
		}
		return repair.apply(answer);
	}

	int charged() {
		return charged.get();
	}
}
