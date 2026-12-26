package ch.gdevxy.gemumasuta.illustration.application;

import java.time.Duration;
import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.boot.context.properties.bind.DefaultValue;

@ConfigurationProperties("gemumasuta.illustration")
public record IllustrationSettings(@DefaultValue("40") int paintingsPerDay, @DefaultValue("100") int paintingsPerDayTogether,
		@DefaultValue("90s") Duration paintingTimeout) {
}
