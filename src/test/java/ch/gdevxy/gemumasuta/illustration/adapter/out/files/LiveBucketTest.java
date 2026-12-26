package ch.gdevxy.gemumasuta.illustration.adapter.out.files;

import static org.assertj.core.api.Assertions.assertThat;

import ch.gdevxy.gemumasuta.illustration.domain.PictureFiles;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.condition.EnabledIfSystemProperty;
import org.springframework.boot.context.properties.EnableConfigurationProperties;
import org.springframework.boot.test.context.ConfigDataApplicationContextInitializer;
import org.springframework.boot.test.context.runner.ApplicationContextRunner;
import org.springframework.context.annotation.Configuration;
import org.springframework.context.annotation.Import;

/**
 * Writes, reads and deletes one picture in the real production bucket, so it only runs when asked:
 * {@code ./mvnw test -Dtest=LiveBucketTest -Dpictures.live=true}, with R2_ACCESS_KEY and R2_SECRET_KEY set.
 */
@EnabledIfSystemProperty(named = "pictures.live", matches = "true")
class LiveBucketTest {

	@Test
	void the_production_bucket_keeps_a_picture() {
		new ApplicationContextRunner().withUserConfiguration(Storage.class).withInitializer(new ConfigDataApplicationContextInitializer())
				.withPropertyValues("spring.profiles.active=production")
				.run(context -> {
					var files = context.getBean(PictureFiles.class);
					var picture = UUID.randomUUID();
					try {
						files.write(picture, new byte[] {1, 2, 3});
						assertThat(files.read(picture)).contains(new byte[] {1, 2, 3});
					} finally {
						files.delete(picture);
					}
					assertThat(files.read(picture)).isEmpty();
				});
	}

	@Configuration(proxyBeanMethods = false)
	@EnableConfigurationProperties(PictureStorageSettings.class)
	@Import(PictureStorage.class)
	static class Storage {
	}
}
