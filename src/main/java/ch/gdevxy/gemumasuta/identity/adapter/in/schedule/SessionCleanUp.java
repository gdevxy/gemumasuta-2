package ch.gdevxy.gemumasuta.identity.adapter.in.schedule;

import java.util.concurrent.TimeUnit;
import lombok.RequiredArgsConstructor;
import org.springframework.context.annotation.Configuration;
import org.springframework.scheduling.annotation.EnableScheduling;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.session.jdbc.JdbcIndexedSessionRepository;

/** Replaces the timer of Spring Session, which wakes the database every minute and misses its time while the service sleeps. */
@Configuration(proxyBeanMethods = false)
@EnableScheduling
@RequiredArgsConstructor
class SessionCleanUp {

	private final JdbcIndexedSessionRepository sessions;

	/** The first time at the start. */
	@Scheduled(fixedDelay = 1, timeUnit = TimeUnit.HOURS)
	void cleanUp() {
		sessions.cleanUpExpiredSessions();
	}
}
