package ch.gdevxy.gemumasuta.identity.adapter.in.web;

import java.time.Clock;
import java.time.Duration;
import java.util.HashMap;
import java.util.Map;
import java.util.UUID;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Component;

/** Each connection may ask 120 times a minute, so an assistant that runs wild does not slow down everybody else. */
@Component
class RequestLimit {

	private static final int MOST = 120;

	private final Clock clock;
	private final Map<UUID, LastMinute> connections = new HashMap<>();

	@Autowired
	RequestLimit() {
		this(Clock.systemUTC());
	}

	RequestLimit(Clock clock) {
		this.clock = clock;
	}

	/** Counts a request unless there were too many. @return how long to wait, zero when there is room */
	synchronized Duration ask(UUID connection) {
		var now = clock.instant();
		connections.values().removeIf(requests -> requests.isQuiet(now));
		return connections.computeIfAbsent(connection, _ -> new LastMinute(MOST)).count(now);
	}
}
