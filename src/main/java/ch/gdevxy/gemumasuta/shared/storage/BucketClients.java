package ch.gdevxy.gemumasuta.shared.storage;

import java.net.URI;
import java.time.Duration;
import software.amazon.awssdk.auth.credentials.AwsBasicCredentials;
import software.amazon.awssdk.auth.credentials.StaticCredentialsProvider;
import software.amazon.awssdk.core.checksums.RequestChecksumCalculation;
import software.amazon.awssdk.regions.Region;
import software.amazon.awssdk.services.s3.S3Client;
import software.amazon.awssdk.services.s3.S3Configuration;

/** Speaks S3 the way Cloudflare R2 understands it, which refuses chunked uploads and does not know the checksums that are added by default. */
public final class BucketClients {

	private BucketClients() {
	}

	/** @param timeout for everything except reading a file to its end */
	public static S3Client open(URI endpoint, String region, String accessKey, String secretKey, Duration timeout) {
		return S3Client.builder()
				.endpointOverride(endpoint)
				.region(Region.of(region))
				.forcePathStyle(true)
				.serviceConfiguration(S3Configuration.builder().chunkedEncodingEnabled(false).build())
				.requestChecksumCalculation(RequestChecksumCalculation.WHEN_REQUIRED)
				.credentialsProvider(StaticCredentialsProvider.create(AwsBasicCredentials.create(accessKey, secretKey)))
				.overrideConfiguration(configuration -> configuration.apiCallTimeout(timeout))
				.build();
	}
}
