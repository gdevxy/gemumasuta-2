package ch.gdevxy.gemumasuta.illustration.adapter.out.files;

import ch.gdevxy.gemumasuta.illustration.adapter.out.files.PictureStorageSettings.Bucket;
import ch.gdevxy.gemumasuta.illustration.domain.PictureFiles;
import java.util.Optional;
import java.util.UUID;
import software.amazon.awssdk.auth.credentials.AwsBasicCredentials;
import software.amazon.awssdk.auth.credentials.StaticCredentialsProvider;
import software.amazon.awssdk.core.checksums.RequestChecksumCalculation;
import software.amazon.awssdk.core.sync.RequestBody;
import software.amazon.awssdk.regions.Region;
import software.amazon.awssdk.services.s3.S3Client;
import software.amazon.awssdk.services.s3.S3Configuration;
import software.amazon.awssdk.services.s3.model.NoSuchKeyException;

/** Speaks S3, as Cloudflare R2 does. The bucket is private, so pictures are only ever seen through this application. */
class BucketPictureFiles implements PictureFiles, AutoCloseable {

	private final S3Client client;
	private final String bucket;

	/** R2 refuses chunked uploads, and does not know the checksums that are added to every upload by default. */
	BucketPictureFiles(Bucket bucket) {
		this.bucket = bucket.name();
		this.client = S3Client.builder()
				.endpointOverride(bucket.endpoint())
				.region(Region.of(bucket.region()))
				.forcePathStyle(true)
				.serviceConfiguration(S3Configuration.builder().chunkedEncodingEnabled(false).build())
				.requestChecksumCalculation(RequestChecksumCalculation.WHEN_REQUIRED)
				.credentialsProvider(StaticCredentialsProvider.create(AwsBasicCredentials.create(bucket.accessKey(), bucket.secretKey())))
				.overrideConfiguration(configuration -> configuration.apiCallTimeout(bucket.timeout()))
				.build();
	}

	@Override
	public void write(UUID picture, byte[] content) {
		client.putObject(request -> request.bucket(bucket).key(picture.toString()), RequestBody.fromBytes(content));
	}

	@Override
	public Optional<byte[]> read(UUID picture) {
		try {
			return Optional.of(client.getObjectAsBytes(request -> request.bucket(bucket).key(picture.toString())).asByteArray());
		} catch (NoSuchKeyException e) {
			return Optional.empty();
		}
	}

	@Override
	public void delete(UUID picture) {
		client.deleteObject(request -> request.bucket(bucket).key(picture.toString()));
	}

	@Override
	public void close() {
		client.close();
	}
}
