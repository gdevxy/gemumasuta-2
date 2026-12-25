package ch.gdevxy.gemumasuta.illustration.application;

import java.nio.file.Path;
import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.boot.context.properties.bind.DefaultValue;

@ConfigurationProperties("gemumasuta.illustration")
public record IllustrationSettings(Path directory, @DefaultValue("40") int paintingsPerDay) {
}
