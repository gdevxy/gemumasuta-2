package ch.gdevxy.gemumasuta.bookshelf.adapter.out.files;

import java.net.URI;
import java.nio.file.Path;
import java.time.Duration;
import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.boot.context.properties.bind.DefaultValue;

@ConfigurationProperties("gemumasuta.bookshelf.storage")
record BookStorageSettings(Path directory, Bucket bucket) {

	BookStorageSettings {
		if (directory == null && bucket == null) {
			throw new IllegalArgumentException("There is no place to keep books. Set gemumasuta.bookshelf.storage.directory or .bucket");
		}
		if (directory != null && bucket != null) {
			throw new IllegalArgumentException("Books live either in a directory or in a bucket, not in both");
		}
	}

	/** @param prefix stands before the name of every book, so that they can share a bucket with something else */
	record Bucket(URI endpoint, @DefaultValue("auto") String region, String name, @DefaultValue("books/") String prefix, String accessKey, String secretKey,
			@DefaultValue("60s") Duration timeout) {

		Bucket {
			require(endpoint == null ? null : endpoint.toString(), "gemumasuta.bookshelf.storage.bucket.endpoint");
			require(name, "gemumasuta.bookshelf.storage.bucket.name");
			require(accessKey, "R2_ACCESS_KEY");
			require(secretKey, "R2_SECRET_KEY");
		}

		private static void require(String value, String name) {
			if (value == null || value.isBlank()) {
				throw new IllegalArgumentException("Books cannot be kept in the bucket: " + name + " is missing");
			}
		}

		/** Leaves out the keys, so that they never reach a log. */
		@Override
		public String toString() {
			return "Bucket[" + name + " at " + endpoint + "]";
		}
	}
}
