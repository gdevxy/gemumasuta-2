package ch.gdevxy.gemumasuta.identity.adapter.in.schedule;

import static org.assertj.core.api.Assertions.assertThat;

import ch.gdevxy.gemumasuta.identity.IdentityTest;
import java.time.Duration;
import java.time.Instant;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.session.Session;
import org.springframework.session.SessionRepository;

@IdentityTest
class SessionCleanUpTest {

	@Autowired
	SessionCleanUp cleanUp;
	@Autowired
	SessionRepository<? extends Session> sessions;
	@Autowired
	JdbcClient jdbc;
	@Value("${spring.session.jdbc.cleanup-cron}")
	String timer;

	@Test
	void sessions_that_are_over_are_removed_without_the_timer_that_keeps_the_service_awake() {
		var over = stored(sessions, Instant.now().minus(Duration.ofMinutes(6)));
		var lasting = stored(sessions, Instant.now());

		cleanUp.cleanUp();

		assertThat(jdbc.sql("SELECT session_id FROM identity.web_session").query(String.class).list()).contains(lasting).doesNotContain(over);
		assertThat(timer).isEqualTo("-");
	}

	private static <S extends Session> String stored(SessionRepository<S> sessions, Instant lastUsed) {
		var session = sessions.createSession();
		session.setMaxInactiveInterval(Duration.ofMinutes(5));
		session.setLastAccessedTime(lastUsed);
		sessions.save(session);
		return session.getId();
	}
}
