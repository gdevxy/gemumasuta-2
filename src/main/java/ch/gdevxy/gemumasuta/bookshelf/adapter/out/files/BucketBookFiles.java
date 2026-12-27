package ch.gdevxy.gemumasuta.bookshelf.adapter.out.files;

import ch.gdevxy.gemumasuta.bookshelf.adapter.out.files.BookStorageSettings.Bucket;
import ch.gdevxy.gemumasuta.bookshelf.domain.BookFiles;
import ch.gdevxy.gemumasuta.shared.storage.BucketClients;
import java.io.FilterInputStream;
import java.io.IOException;
import java.io.InputStream;
import java.util.Optional;
import java.util.UUID;
import software.amazon.awssdk.core.ResponseInputStream;
import software.amazon.awssdk.core.sync.RequestBody;
import software.amazon.awssdk.services.s3.S3Client;
import software.amazon.awssdk.services.s3.model.CompletedPart;
import software.amazon.awssdk.services.s3.model.GetObjectResponse;
import software.amazon.awssdk.services.s3.model.NoSuchKeyException;
import software.amazon.awssdk.services.s3.model.NoSuchUploadException;

/** Speaks S3, as Cloudflare R2 does. The storage itself puts the pieces together, so a book never passes through here as a whole. */
class BucketBookFiles implements BookFiles, AutoCloseable {

	private final S3Client client;
	private final String bucket;
	private final String prefix;

	BucketBookFiles(Bucket bucket) {
		this.bucket = bucket.name();
		this.prefix = bucket.prefix();
		this.client = BucketClients.open(bucket.endpoint(), bucket.region(), bucket.accessKey(), bucket.secretKey(), bucket.timeout());
	}

	@Override
	public String begin(UUID file) {
		return client.createMultipartUpload(request -> request.bucket(bucket).key(book(file)).contentType("application/pdf")).uploadId();
	}

	/** Parts count from 1 there. */
	@Override
	public void write(UUID file, String handle, int piece, byte[] content) {
		client.uploadPart(request -> request.bucket(bucket).key(book(file)).uploadId(handle).partNumber(piece + 1), RequestBody.fromBytes(content));
	}

	@Override
	public void assemble(UUID file, String handle, int pieces) {
		if (exists(file)) {
			return;
		}
		var parts = client.listPartsPaginator(request -> request.bucket(bucket).key(book(file)).uploadId(handle)).parts().stream()
				.filter(part -> part.partNumber() <= pieces)
				.map(part -> CompletedPart.builder().partNumber(part.partNumber()).eTag(part.eTag()).build()).toList();
		client.completeMultipartUpload(request -> request.bucket(bucket).key(book(file)).uploadId(handle).multipartUpload(whole -> whole.parts(parts)));
	}

	private boolean exists(UUID file) {
		try {
			client.headObject(request -> request.bucket(bucket).key(book(file)));
			return true;
		} catch (NoSuchKeyException _) {
			return false;
		}
	}

	@Override
	public InputStream read(UUID file, long from, long length) {
		return new Abandonable(client.getObject(request -> request.bucket(bucket).key(book(file)).range("bytes=" + from + "-" + (from + length - 1))));
	}

	@Override
	public void writeCover(UUID file, byte[] jpeg) {
		client.putObject(request -> request.bucket(bucket).key(coverOf(file)).contentType("image/jpeg"), RequestBody.fromBytes(jpeg));
	}

	@Override
	public Optional<byte[]> cover(UUID file) {
		try {
			return Optional.of(client.getObjectAsBytes(request -> request.bucket(bucket).key(coverOf(file))).asByteArray());
		} catch (NoSuchKeyException _) {
			return Optional.empty();
		}
	}

	@Override
	public void delete(UUID file, String handle) {
		if (handle != null) {
			abort(file, handle);
		}
		client.deleteObject(request -> request.bucket(bucket).key(book(file)));
		client.deleteObject(request -> request.bucket(bucket).key(coverOf(file)));
	}

	private void abort(UUID file, String handle) {
		try {
			client.abortMultipartUpload(request -> request.bucket(bucket).key(book(file)).uploadId(handle));
		} catch (NoSuchUploadException _) {
			// Put together or removed before.
		}
	}

	private String book(UUID file) {
		return prefix + file + "/book.pdf";
	}

	private String coverOf(UUID file) {
		return prefix + file + "/cover.jpg";
	}

	@Override
	public void close() {
		client.close();
	}

	/** Closing would read the rest of the book first, when a reader goes away in the middle. */
	private static final class Abandonable extends FilterInputStream {

		private final ResponseInputStream<GetObjectResponse> content;
		private boolean ended;

		Abandonable(ResponseInputStream<GetObjectResponse> content) {
			super(content);
			this.content = content;
		}

		@Override
		public int read() throws IOException {
			int next = super.read();
			ended |= next < 0;
			return next;
		}

		@Override
		public int read(byte[] target, int offset, int length) throws IOException {
			int count = super.read(target, offset, length);
			ended |= count < 0;
			return count;
		}

		@Override
		public void close() throws IOException {
			if (ended) {
				super.close();
			} else {
				content.abort();
			}
		}
	}
}
