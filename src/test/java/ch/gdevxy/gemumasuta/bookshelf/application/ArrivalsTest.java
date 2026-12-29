package ch.gdevxy.gemumasuta.bookshelf.application;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatExceptionOfType;
import static org.assertj.core.api.Assertions.catchThrowableOfType;
import static org.awaitility.Awaitility.await;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyInt;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.atLeast;
import static org.mockito.Mockito.doAnswer;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.timeout;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import ch.gdevxy.gemumasuta.bookshelf.BookKind;
import ch.gdevxy.gemumasuta.bookshelf.domain.BookFiles;
import ch.gdevxy.gemumasuta.bookshelf.domain.BookReader;
import ch.gdevxy.gemumasuta.bookshelf.domain.BookReader.Inspection;
import ch.gdevxy.gemumasuta.bookshelf.domain.BookWords;
import ch.gdevxy.gemumasuta.bookshelf.domain.Books;
import ch.gdevxy.gemumasuta.bookshelf.domain.ConflictException;
import ch.gdevxy.gemumasuta.bookshelf.domain.Fingerprint;
import ch.gdevxy.gemumasuta.bookshelf.domain.Pieces;
import ch.gdevxy.gemumasuta.bookshelf.domain.ShelvedBook;
import ch.gdevxy.gemumasuta.bookshelf.domain.Upload;
import ch.gdevxy.gemumasuta.bookshelf.domain.Uploads;
import ch.gdevxy.gemumasuta.ruleset.GameKeys;
import ch.gdevxy.gemumasuta.shared.GmId;
import ch.gdevxy.gemumasuta.shared.NotFoundException;
import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Path;
import java.security.MessageDigest;
import java.time.Duration;
import java.time.Instant;
import java.util.HexFormat;
import java.util.List;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.Executors;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;

/** Moments that are too short to meet over HTTP. */
class ArrivalsTest {

	private static final byte[] FILE = "%PDF- kettles".getBytes(StandardCharsets.UTF_8);
	private static final GmId GM = new GmId(UUID.randomUUID());

	@TempDir
	Path place;

	private final Uploads uploads = mock();
	private final Books books = mock();
	private final Shelving shelving = mock();
	private final BookFiles files = mock();
	private final BookReader reader = mock();
	private Desk desk;
	private Arrivals arrivals;

	@BeforeEach
	void a_quiet_shelf() throws IOException {
		var settings = new BookshelfSettings(place, Duration.ZERO, Duration.ZERO, Duration.ofMillis(200), Duration.ZERO);
		desk = new Desk(files, settings);
		arrivals = new Arrivals(uploads, books, shelving, files, reader, desk, mock(), settings);
		when(files.begin(any())).thenReturn("handle");
		when(files.read(any(), anyLong(), anyLong())).thenAnswer(_ -> new ByteArrayInputStream(FILE));
		when(uploads.beginFinishing(any(), any(), any())).thenReturn(true);
	}

	@AfterEach
	void clear() throws IOException {
		desk.clearAll();
	}

	@Test
	void an_upload_given_up_while_its_first_piece_arrives_leaves_nothing_in_the_storage() {
		var upload = upload(null, Set.of());
		when(uploads.find(GM, upload.id())).thenReturn(Optional.of(upload), Optional.empty());
		when(uploads.keepHandle(any(), any())).thenReturn(false);

		assertThatExceptionOfType(NotFoundException.class).isThrownBy(() -> arrivals.receive(GM, upload.id(), 0, new ByteArrayInputStream(FILE)));

		verify(shelving).forget(upload, "handle");
		verify(files, never()).write(any(), any(), anyInt(), any());
	}

	@Test
	void an_upload_given_up_while_a_piece_is_stored_leaves_nothing_in_the_storage() {
		var upload = upload("handle", Set.of());
		when(uploads.find(GM, upload.id())).thenReturn(Optional.of(upload), Optional.empty());
		doThrow(new NotFoundException("Upload")).when(uploads).arrived(any(), eq(0), eq(false));

		assertThatExceptionOfType(NotFoundException.class).isThrownBy(() -> arrivals.receive(GM, upload.id(), 0, new ByteArrayInputStream(FILE)));

		verify(shelving).forget(upload, "handle");
	}

	@Test
	void the_first_piece_that_was_slower_clears_only_its_own_handle() throws IOException {
		var upload = upload(null, Set.of());
		when(uploads.find(GM, upload.id())).thenReturn(Optional.of(upload), Optional.of(upload("other", Set.of())));

		arrivals.receive(GM, upload.id(), 0, new ByteArrayInputStream(FILE));

		verify(files).delete(upload.file(), "handle");
		verify(files).write(upload.file(), "other", 0, FILE);
	}

	@Test
	void whoever_waited_long_enough_learns_that_it_is_still_being_done() {
		var upload = known();
		when(uploads.beginFinishing(any(), any(), any())).thenReturn(false);

		assertThat(catchThrowableOfType(ConflictException.class, () -> arrivals.finish(GM, upload.id())).reason()).isEqualTo(ConflictException.Reason.BEING_FINISHED);
	}

	@Test
	void a_turn_is_renewed_as_long_as_finishing_takes_and_no_longer() {
		var upload = known();
		doAnswer(_ -> {
			verify(uploads, timeout(5_000).atLeast(3)).goOnFinishing(eq(upload), any(), any());
			return mock(ShelvedBook.class);
		}).when(shelving).shareKnown(upload);

		arrivals.finish(GM, upload.id());

		verify(uploads, atLeast(3)).goOnFinishing(eq(upload), any(), any());
		verify(uploads).stopFinishing(eq(upload), any());
		await().until(() -> Thread.getAllStackTraces().keySet().stream().noneMatch(thread -> thread.getName().equals("finishing")));
	}

	@Test
	void whoever_was_overtaken_answers_with_the_book_of_the_other() {
		var upload = known();
		var book = mock(ShelvedBook.class);
		when(shelving.shareKnown(upload)).thenThrow(new NotFoundException("Upload"));
		when(books.broughtBy(GM, upload.id())).thenReturn(Optional.of(book));

		assertThat(arrivals.finish(GM, upload.id())).isSameAs(book);
	}

	@Test
	void only_one_copy_of_an_arriving_book_lies_on_the_disk() throws Exception {
		var first = arrived();
		var second = arrived();
		var goOn = new CountDownLatch(1);
		when(reader.inspect(any())).thenAnswer(_ -> {
			goOn.await();
			return new Inspection(1, false, List.of());
		});
		when(shelving.shelve(any(), any())).thenAnswer(call -> {
			var book = mock(ShelvedBook.class);
			when(book.file()).thenReturn(call.<Upload>getArgument(0).file());
			return book;
		});

		try (var threads = Executors.newVirtualThreadPerTaskExecutor(); AutoCloseable _ = goOn::countDown) {
			threads.submit(() -> arrivals.finish(GM, first.id()));
			verify(reader, timeout(5_000)).inspect(any());
			threads.submit(() -> arrivals.finish(GM, second.id()));
			verify(files, timeout(5_000)).assemble(eq(second.file()), any(), anyInt());
			verify(files, never()).read(eq(second.file()), anyLong(), anyLong());
		}

		verify(files).read(eq(second.file()), anyLong(), anyLong());
	}

	private Upload known() {
		var upload = new Upload(UUID.randomUUID(), GM, words(), new Pieces(FILE.length), fingerprint(), UUID.randomUUID(), UUID.randomUUID(), List.of(), null, Set.of(), Set.of(), Instant.now());
		when(uploads.find(GM, upload.id())).thenReturn(Optional.of(upload));
		return upload;
	}

	private Upload arrived() {
		var upload = upload("handle", Set.of(0));
		when(uploads.find(GM, upload.id())).thenReturn(Optional.of(upload));
		return upload;
	}

	private static Upload upload(String handle, Set<Integer> stored) {
		return new Upload(UUID.randomUUID(), GM, words(), new Pieces(FILE.length), fingerprint(), UUID.randomUUID(), null, List.of(0), handle, stored, Set.of(), Instant.now());
	}

	private static BookWords words() {
		return new BookWords(GameKeys.SHADOWRUN, "Kettles", BookKind.RULES, null);
	}

	private static Fingerprint fingerprint() {
		try {
			return new Fingerprint(HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256").digest(FILE)));
		} catch (java.security.NoSuchAlgorithmException e) {
			throw new IllegalStateException(e);
		}
	}
}
