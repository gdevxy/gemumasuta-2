package ch.gdevxy.gemumasuta.identity.adapter.in.web;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.ZoneId;
import java.time.ZoneOffset;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Primary;

/** Lets a minute pass whenever a limit looks at the time, so that tests do not run into one unless they stop the time. */
@TestConfiguration(proxyBeanMethods = false)
class TimeForLimits {

	@Bean
	PassingTime passingTime() {
		return new PassingTime();
	}

	@Bean
	@Primary
	RequestLimit roomForRequests(PassingTime time) {
		return new RequestLimit(time);
	}

	@Bean
	@Primary
	ConnectRequests requestsWithTime(SignInProviders providers, PassingTime time) {
		return new ConnectRequests(providers, time);
	}

	static class PassingTime extends Clock {

		private Instant now = Instant.parse("2027-01-01T00:00:00Z");
		private boolean stopped;

		synchronized void stop() {
			pass(Duration.ofMinutes(1));
			stopped = true;
		}

		synchronized void goOn() {
			stopped = false;
		}

		synchronized void pass(Duration time) {
			now = now.plus(time);
		}

		@Override
		public synchronized Instant instant() {
			if (!stopped) {
				pass(Duration.ofMinutes(1));
			}
			return now;
		}

		@Override
		public ZoneId getZone() {
			return ZoneOffset.UTC;
		}

		@Override
		public Clock withZone(ZoneId zone) {
			return this;
		}
	}
}
