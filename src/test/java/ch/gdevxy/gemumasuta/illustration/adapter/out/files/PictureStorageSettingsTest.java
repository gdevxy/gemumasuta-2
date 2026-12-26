package ch.gdevxy.gemumasuta.illustration.adapter.out.files;

import static org.assertj.core.api.Assertions.assertThat;

import ch.gdevxy.gemumasuta.illustration.domain.PictureFiles;
import java.net.URI;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import org.springframework.boot.context.properties.EnableConfigurationProperties;
import org.springframework.boot.test.context.ConfigDataApplicationContextInitializer;
import org.springframework.boot.test.context.runner.ApplicationContextRunner;
import org.springframework.context.annotation.Configuration;
import org.springframework.context.annotation.Import;

class PictureStorageSettingsTest {

	private static final String STORAGE = "gemumasuta.illustration.storage.";

	private final ApplicationContextRunner application = new ApplicationContextRunner().withUserConfiguration(Storage.class);
	private final ApplicationContextRunner production = application
			.withInitializer(new ConfigDataApplicationContextInitializer())
			.withPropertyValues("spring.profiles.active=production", "R2_ACCESS_KEY=the-access-key", "R2_SECRET_KEY=the-secret-key");

	@Test
	void the_application_refuses_to_start_without_a_place_for_pictures() {
		application.run(context -> assertThat(context).getFailure().rootCause().hasMessageContaining("no place to keep pictures"));
	}

	@Test
	void the_application_refuses_to_start_with_two_places_for_pictures() {
		application.withPropertyValues(STORAGE + "directory=target/pictures", STORAGE + "bucket.endpoint=https://example.org",
						STORAGE + "bucket.name=pictures", STORAGE + "bucket.access-key=a", STORAGE + "bucket.secret-key=b")
				.run(context -> assertThat(context).getFailure().rootCause().hasMessageContaining("either"));
	}

	@ParameterizedTest
	@ValueSource(strings = {"endpoint", "name"})
	void a_bucket_needs_an_address_and_a_name(String missing) {
		application.withPropertyValues(STORAGE + "bucket.endpoint=https://example.org", STORAGE + "bucket.name=pictures",
						STORAGE + "bucket.access-key=a", STORAGE + "bucket.secret-key=b", STORAGE + "bucket." + missing + "=")
				.run(context -> assertThat(context).getFailure().rootCause().hasMessageContaining(STORAGE + "bucket." + missing));
	}

	@Test
	void a_directory_is_enough() {
		application.withPropertyValues(STORAGE + "directory=target/pictures")
				.run(context -> assertThat(context.getBean(PictureFiles.class)).isInstanceOf(DiskPictureFiles.class));
	}

	@Test
	void production_keeps_pictures_in_the_private_bucket() {
		production.run(context -> {
			assertThat(context.getBean(PictureFiles.class)).isInstanceOf(BucketPictureFiles.class);
			var settings = context.getBean(PictureStorageSettings.class);
			assertThat(settings.directory()).isNull();
			assertThat(settings.bucket().name()).isEqualTo("gemumasuta-pictures");
			assertThat(settings.bucket().region()).isEqualTo("auto");
			assertThat(settings.bucket().endpoint())
					.isEqualTo(URI.create("https://8377711659499fd311a7f677fa37955d.eu.r2.cloudflarestorage.com"));
		});
	}

	@ParameterizedTest
	@ValueSource(strings = {"R2_ACCESS_KEY", "R2_SECRET_KEY"})
	void production_refuses_to_start_without_a_key(String missing) {
		production.withPropertyValues(missing + "=")
				.run(context -> assertThat(context).getFailure().rootCause().hasMessageContaining(missing + " is missing"));
	}

	@Test
	void the_keys_are_never_printed() {
		production.run(context -> assertThat(context.getBean(PictureStorageSettings.class).toString())
				.contains("gemumasuta-pictures").doesNotContain("the-access-key", "the-secret-key"));
	}

	@Configuration(proxyBeanMethods = false)
	@EnableConfigurationProperties(PictureStorageSettings.class)
	@Import(PictureStorage.class)
	static class Storage {
	}
}
