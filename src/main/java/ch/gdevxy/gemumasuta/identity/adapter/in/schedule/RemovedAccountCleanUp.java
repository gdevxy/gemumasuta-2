package ch.gdevxy.gemumasuta.identity.adapter.in.schedule;

import ch.gdevxy.gemumasuta.identity.application.Farewell;
import java.time.Instant;
import java.util.concurrent.TimeUnit;
import lombok.RequiredArgsConstructor;
import org.springframework.context.annotation.Configuration;
import org.springframework.scheduling.annotation.EnableScheduling;
import org.springframework.scheduling.annotation.Scheduled;

@Configuration(proxyBeanMethods = false)
@EnableScheduling
@RequiredArgsConstructor
class RemovedAccountCleanUp {

	private final Farewell farewell;

	/** The first time at the start, so that a service which sleeps most of the day does it whenever it wakes. */
	@Scheduled(fixedDelay = 1, timeUnit = TimeUnit.HOURS)
	void sweep() {
		farewell.sweep(Instant.now());
	}
}
