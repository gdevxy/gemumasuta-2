package ch.gdevxy.gemumasuta.illustration.adapter.in.schedule;

import ch.gdevxy.gemumasuta.illustration.application.Gallery;
import java.time.Instant;
import java.util.concurrent.TimeUnit;
import lombok.RequiredArgsConstructor;
import org.springframework.context.annotation.Configuration;
import org.springframework.scheduling.annotation.EnableScheduling;
import org.springframework.scheduling.annotation.Scheduled;

@Configuration(proxyBeanMethods = false)
@EnableScheduling
@RequiredArgsConstructor
class ReplacedPictureCleanUp {

	private final Gallery gallery;

	@Scheduled(fixedDelay = 1, timeUnit = TimeUnit.HOURS)
	void clear() {
		gallery.clearReplaced(Instant.now());
	}
}
