package ch.gdevxy.gemumasuta.bookshelf.adapter.out.files;

import ch.gdevxy.gemumasuta.bookshelf.domain.BookFiles;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

@Configuration(proxyBeanMethods = false)
class BookStorage {

	@Bean
	BookFiles bookFiles(BookStorageSettings settings) {
		return settings.bucket() == null ? new DiskBookFiles(settings.directory()) : new BucketBookFiles(settings.bucket());
	}
}
