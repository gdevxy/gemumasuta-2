package ch.gdevxy.gemumasuta.identity.adapter.in.web;

import jakarta.servlet.http.HttpServletResponse;
import java.time.Duration;
import java.time.Instant;
import java.util.ArrayDeque;
import java.util.Deque;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;

/** Counts what happened within the last minute. In memory, because there is a single instance. Its owner takes care of threads. */
final class LastMinute {

	private static final Duration MINUTE = Duration.ofMinutes(1);

	private final int most;
	private final Deque<Instant> recent = new ArrayDeque<>();

	LastMinute(int most) {
		this.most = most;
	}

	/** Counts one more unless there were too many. @return how long to wait, zero when there is room */
	Duration count(Instant now) {
		forget(now);
		if (recent.size() >= most) {
			return Duration.between(now, recent.peekFirst().plus(MINUTE));
		}
		recent.addLast(now);
		return Duration.ZERO;
	}

	boolean isQuiet(Instant now) {
		forget(now);
		return recent.isEmpty();
	}

	private void forget(Instant now) {
		while (!recent.isEmpty() && !recent.peekFirst().plus(MINUTE).isAfter(now)) {
			recent.removeFirst();
		}
	}

	static void refuse(HttpServletResponse response, Duration wait) {
		response.setHeader(HttpHeaders.RETRY_AFTER, String.valueOf(wait.plusMillis(999).toSeconds()));
		response.setStatus(HttpStatus.TOO_MANY_REQUESTS.value());
	}
}
