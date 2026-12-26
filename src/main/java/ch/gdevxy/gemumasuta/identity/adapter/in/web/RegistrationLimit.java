package ch.gdevxy.gemumasuta.identity.adapter.in.web;

import java.time.Clock;
import java.time.Duration;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Component;

/** Anybody may register, so everybody together may do it 20 times a minute. */
@Component
class RegistrationLimit {

	private final Clock clock;
	private final LastMinute registrations = new LastMinute(20);

	@Autowired
	RegistrationLimit() {
		this(Clock.systemUTC());
	}

	RegistrationLimit(Clock clock) {
		this.clock = clock;
	}

	/** Counts a registration unless there were too many. @return how long to wait, zero when there is room */
	synchronized Duration register() {
		return registrations.count(clock.instant());
	}
}
