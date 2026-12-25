package ch.gdevxy.gemumasuta.illustration.application;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;
import org.springframework.boot.context.properties.EnableConfigurationProperties;
import org.springframework.boot.test.context.runner.ApplicationContextRunner;
import org.springframework.context.annotation.Configuration;

class IllustrationSettingsTest {

	private final ApplicationContextRunner application = new ApplicationContextRunner().withUserConfiguration(Settings.class);

	@Test
	void the_application_refuses_to_start_without_a_place_for_pictures() {
		application.run(context -> assertThat(context).hasFailed());
		application.withPropertyValues("gemumasuta.illustration.directory=${NO_SUCH_VOLUME}/pictures")
				.run(context -> assertThat(context).getFailure().rootCause().hasMessageContaining("Attach a volume"));
	}

	@Test
	void a_real_directory_is_enough() {
		application.withPropertyValues("gemumasuta.illustration.directory=/data/pictures")
				.run(context -> assertThat(context.getBean(IllustrationSettings.class).directory()).hasToString("/data/pictures"));
	}

	@Configuration(proxyBeanMethods = false)
	@EnableConfigurationProperties(IllustrationSettings.class)
	static class Settings {
	}
}
