package ch.gdevxy.gemumasuta.bookshelf.adapter.out.files;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatExceptionOfType;

import ch.gdevxy.gemumasuta.bookshelf.adapter.out.files.BookStorageSettings.Bucket;
import ch.gdevxy.gemumasuta.bookshelf.domain.BookFiles;
import com.sun.net.httpserver.Headers;
import com.sun.net.httpserver.HttpServer;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.net.InetAddress;
import java.net.InetSocketAddress;
import java.net.URI;
import java.time.Duration;
import java.util.UUID;
import org.junit.jupiter.api.AfterAll;
import org.junit.jupiter.api.BeforeAll;
import org.junit.jupiter.api.Test;
import org.testcontainers.containers.GenericContainer;
import org.testcontainers.containers.wait.strategy.Wait;
import org.testcontainers.images.builder.Transferable;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;
import software.amazon.awssdk.auth.credentials.AwsBasicCredentials;
import software.amazon.awssdk.auth.credentials.StaticCredentialsProvider;
import software.amazon.awssdk.regions.Region;
import software.amazon.awssdk.services.s3.S3Client;
import software.amazon.awssdk.services.s3.model.S3Exception;

/** Against a real S3-compatible store, which checks the signature of every request. */
@Testcontainers
class BucketBookFilesTest extends BookFilesContract {

	private static final String BUCKET = "shared";
	private static final String REGION = "us-east-1";
	private static final String ACCESS_KEY = "test-access";
	private static final String SECRET_KEY = "test-secret";
	private static final String IDENTITIES = """
			{"identities": [{"name": "test", "credentials": [{"accessKey": "%s", "secretKey": "%s"}], "actions": ["Admin"]}]}
			""".formatted(ACCESS_KEY, SECRET_KEY);

	/** SeaweedFS 4.48. Ready once it refuses an unsigned request. */
	@Container
	static final GenericContainer<?> STORE = new GenericContainer<>(
			"chrislusf/seaweedfs@sha256:4e61d15fd35994cb1e43e1e553dff106794841fd9a99ade2fc8c8bfce4d7872d")
			.withCopyToContainer(Transferable.of(IDENTITIES), "/etc/seaweedfs/s3.json")
			.withCommand("server", "-dir=/data", "-s3", "-s3.config=/etc/seaweedfs/s3.json")
			.withExposedPorts(8333)
			.waitingFor(Wait.forHttp("/").forPort(8333).forStatusCode(403).withStartupTimeout(Duration.ofMinutes(2)));

	private static BucketBookFiles files;

	@BeforeAll
	static void create_the_bucket() {
		try (var admin = admin()) {
			admin.createBucket(request -> request.bucket(BUCKET));
		}
		files = files(store(), BUCKET, SECRET_KEY, Duration.ofSeconds(20));
	}

	@AfterAll
	static void close() {
		files.close();
	}

	@Override
	BookFiles files() {
		return files;
	}

	@Test
	void books_lie_below_their_own_prefix() {
		var file = UUID.randomUUID();
		files.writeCover(file, new byte[] {1});

		try (var admin = admin()) {
			assertThat(admin.headObject(request -> request.bucket(BUCKET).key("books/" + file + "/cover.jpg")).contentLength()).isOne();
		}
	}

	@Test
	void wrong_keys_are_an_error_and_not_a_missing_cover() {
		try (var stranger = files(store(), BUCKET, "wrong", Duration.ofSeconds(20))) {
			assertThatExceptionOfType(S3Exception.class).isThrownBy(() -> stranger.cover(UUID.randomUUID())).returns(403, S3Exception::statusCode);
		}
	}

	/** R2 refuses the chunked uploads and checksum trailers this client sends by default, and the store above does not. */
	@Test
	void a_piece_is_sent_exactly_as_it_is() throws IOException {
		var headers = new Headers();
		var body = new ByteArrayOutputStream();
		var store = HttpServer.create(new InetSocketAddress(InetAddress.getLoopbackAddress(), 0), 0);
		store.createContext("/", exchange -> {
			headers.putAll(exchange.getRequestHeaders());
			exchange.getRequestBody().transferTo(body);
			exchange.sendResponseHeaders(200, -1);
			exchange.close();
		});
		store.start();
		try (var bucket = files(URI.create("http://127.0.0.1:" + store.getAddress().getPort()), BUCKET, SECRET_KEY, Duration.ofSeconds(20))) {
			bucket.write(UUID.randomUUID(), "handle", 0, new byte[] {1, 2, 3});
		} finally {
			store.stop(0);
		}

		assertThat(body.toByteArray()).containsExactly(1, 2, 3);
		assertThat(headers).doesNotContainKeys("Content-encoding", "X-amz-trailer", "X-amz-checksum-crc32");
	}

	private static BucketBookFiles files(URI endpoint, String bucket, String secretKey, Duration timeout) {
		return new BucketBookFiles(new Bucket(endpoint, REGION, bucket, "books/", ACCESS_KEY, secretKey, timeout));
	}

	private static S3Client admin() {
		return S3Client.builder().endpointOverride(store()).region(Region.of(REGION)).forcePathStyle(true)
				.credentialsProvider(StaticCredentialsProvider.create(AwsBasicCredentials.create(ACCESS_KEY, SECRET_KEY))).build();
	}

	private static URI store() {
		return URI.create("http://" + STORE.getHost() + ":" + STORE.getMappedPort(8333));
	}
}
