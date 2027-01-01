package ch.gdevxy.gemumasuta.illustration.adapter.in.schedule;

import ch.gdevxy.gemumasuta.illustration.application.Gallery;
import ch.gdevxy.gemumasuta.illustration.application.PortraitWall;
import java.time.Instant;
import java.util.concurrent.TimeUnit;
import lombok.RequiredArgsConstructor;
import org.springframework.context.annotation.Configuration;
import org.springframework.scheduling.annotation.EnableScheduling;
import org.springframework.scheduling.annotation.Scheduled;

@Configuration(proxyBeanMethods = false)
@EnableScheduling
@RequiredArgsConstructor
class OldPictureCleanUp {

	private final Gallery gallery;
	private final PortraitWall wall;

	@Scheduled(fixedDelay = 1, timeUnit = TimeUnit.HOURS)
	void replaceUnusedPortraits() {
		wall.replaceUnused(Instant.now());
	}

	@Scheduled(fixedDelay = 1, timeUnit = TimeUnit.HOURS)
	void clearReplaced() {
		gallery.clearReplaced(Instant.now());
	}

	@Scheduled(fixedDelay = 1, timeUnit = TimeUnit.HOURS)
	void clearUnusedPlaces() {
		gallery.clearUnusedPlaces(Instant.now());
	}

	@Scheduled(fixedDelay = 1, timeUnit = TimeUnit.HOURS)
	void clearDiscarded() {
		gallery.clearDiscarded(Instant.now());
	}
}
