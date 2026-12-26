package ch.gdevxy.gemumasuta.identity.adapter.in.schedule;

import ch.gdevxy.gemumasuta.identity.domain.Connections;
import java.util.concurrent.TimeUnit;
import lombok.RequiredArgsConstructor;
import org.springframework.context.annotation.Configuration;
import org.springframework.scheduling.annotation.EnableScheduling;
import org.springframework.scheduling.annotation.Scheduled;

@Configuration(proxyBeanMethods = false)
@EnableScheduling
@RequiredArgsConstructor
class ConnectionCleanUp {

	private final Connections connections;

	@Scheduled(fixedDelay = 1, timeUnit = TimeUnit.HOURS)
	void cleanUp() {
		connections.cleanUp();
	}
}
