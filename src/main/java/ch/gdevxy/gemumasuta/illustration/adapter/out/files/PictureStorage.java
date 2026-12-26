package ch.gdevxy.gemumasuta.illustration.adapter.out.files;

import ch.gdevxy.gemumasuta.illustration.domain.PictureFiles;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

@Configuration(proxyBeanMethods = false)
class PictureStorage {

	@Bean
	PictureFiles pictureFiles(PictureStorageSettings settings) {
		return settings.bucket() == null ? new DiskPictureFiles(settings.directory()) : new BucketPictureFiles(settings.bucket());
	}
}
