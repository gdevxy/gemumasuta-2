package ch.gdevxy.gemumasuta.illustration.application;

import java.nio.file.Path;
import java.time.Duration;
import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.boot.context.properties.bind.DefaultValue;

@ConfigurationProperties("gemumasuta.illustration")
public record IllustrationSettings(Path directory, @DefaultValue("40") int paintingsPerDay, @DefaultValue("100") int paintingsPerDayTogether,
		@DefaultValue("90s") Duration paintingTimeout) {

	public IllustrationSettings {
		if (directory == null || directory.toString().contains("${")) {
			throw new IllegalArgumentException("There is no place to keep pictures. Attach a volume on Railway, or set PICTURES_DIRECTORY anywhere else");
		}
	}
}
