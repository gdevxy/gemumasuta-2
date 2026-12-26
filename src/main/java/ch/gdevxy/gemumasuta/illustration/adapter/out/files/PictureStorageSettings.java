package ch.gdevxy.gemumasuta.illustration.adapter.out.files;

import java.net.URI;
import java.nio.file.Path;
import java.time.Duration;
import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.boot.context.properties.bind.DefaultValue;

@ConfigurationProperties("gemumasuta.illustration.storage")
record PictureStorageSettings(Path directory, Bucket bucket) {

	PictureStorageSettings {
		if (directory == null && bucket == null) {
			throw new IllegalArgumentException("There is no place to keep pictures. Set gemumasuta.illustration.storage.directory or .bucket");
		}
		if (directory != null && bucket != null) {
			throw new IllegalArgumentException("Pictures live either in a directory or in a bucket, not in both");
		}
	}

	record Bucket(URI endpoint, @DefaultValue("auto") String region, String name, String accessKey, String secretKey,
			@DefaultValue("20s") Duration timeout) {

		Bucket {
			require(endpoint == null ? null : endpoint.toString(), "gemumasuta.illustration.storage.bucket.endpoint");
			require(name, "gemumasuta.illustration.storage.bucket.name");
			require(accessKey, "R2_ACCESS_KEY");
			require(secretKey, "R2_SECRET_KEY");
		}

		private static void require(String value, String name) {
			if (value == null || value.isBlank()) {
				throw new IllegalArgumentException("Pictures cannot be kept in the bucket: " + name + " is missing");
			}
		}

		/** Leaves out the keys, so that they never reach a log. */
		@Override
		public String toString() {
			return "Bucket[" + name + " at " + endpoint + "]";
		}
	}
}
