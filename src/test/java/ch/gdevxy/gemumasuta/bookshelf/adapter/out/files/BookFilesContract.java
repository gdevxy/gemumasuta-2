package ch.gdevxy.gemumasuta.bookshelf.adapter.out.files;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import ch.gdevxy.gemumasuta.bookshelf.domain.BookFiles;
import java.io.IOException;
import java.util.Arrays;
import java.util.Random;
import java.util.UUID;
import org.junit.jupiter.api.Test;

/** What every place for books does. */
abstract class BookFilesContract {

	private static final int PIECE = 5 * 1024 * 1024;

	private final UUID file = UUID.randomUUID();

	abstract BookFiles files();

	@Test
	void pieces_become_one_book_whatever_their_order() throws IOException {
		var book = book(2 * PIECE + 100);
		assemble(book, 2, 0, 1);

		assertThat(files().read(file, 0, book.length)).hasBinaryContent(book);
	}

	@Test
	void a_part_of_a_book_can_be_read_alone() throws IOException {
		var book = book(2 * PIECE + 100);
		assemble(book, 0, 1, 2);

		try (var part = files().read(file, PIECE - 3, 6)) {
			assertThat(part.readAllBytes()).isEqualTo(Arrays.copyOfRange(book, PIECE - 3, PIECE + 3));
		}
	}

	@Test
	void whoever_stops_reading_early_waits_for_nothing() throws IOException {
		var book = book(2 * PIECE);
		assemble(book, 0, 1);

		try (var part = files().read(file, 0, book.length)) {
			assertThat(part.read()).isEqualTo(Byte.toUnsignedInt(book[0]));
		}
	}

	@Test
	void a_piece_sent_twice_counts_once() throws IOException {
		var book = book(PIECE + 5);
		var handle = files().begin(file);
		files().write(file, handle, 0, new byte[PIECE]);
		files().write(file, handle, 1, Arrays.copyOfRange(book, PIECE, book.length));
		files().write(file, handle, 0, Arrays.copyOf(book, PIECE));
		files().assemble(file, handle, 2);

		assertThat(files().read(file, 0, book.length)).hasBinaryContent(book);
	}

	@Test
	void putting_together_again_does_no_harm() throws IOException {
		var book = book(10);
		var handle = assemble(book, 0);

		files().assemble(file, handle, 1);

		assertThat(files().read(file, 0, 10)).hasBinaryContent(book);
	}

	@Test
	void a_cover_is_kept_beside_the_book() {
		assertThat(files().cover(file)).isEmpty();
		files().writeCover(file, new byte[] {1, 2, 3});

		assertThat(files().cover(file)).hasValue(new byte[] {1, 2, 3});
	}

	@Test
	void a_removed_book_is_gone_with_its_cover() {
		var handle = assemble(book(10), 0);
		files().writeCover(file, new byte[] {1});

		files().delete(file, handle);

		assertThat(files().cover(file)).isEmpty();
		assertThatThrownBy(() -> files().read(file, 0, 10)).isInstanceOf(RuntimeException.class);
	}

	@Test
	void pieces_that_were_never_put_together_can_be_removed_too() {
		var handle = files().begin(file);
		files().write(file, handle, 0, new byte[] {1});

		files().delete(file, handle);

		assertThatThrownBy(() -> files().assemble(file, handle, 1)).isInstanceOf(RuntimeException.class);
	}

	@Test
	void removing_what_is_not_there_does_nothing() {
		files().delete(UUID.randomUUID(), null);
		var handle = assemble(book(10), 0);
		files().delete(file, handle);
		files().delete(file, handle);
	}

	private String assemble(byte[] book, int... order) {
		var handle = files().begin(file);
		for (int piece : order) {
			files().write(file, handle, piece, Arrays.copyOfRange(book, piece * PIECE, Math.min(book.length, (piece + 1) * PIECE)));
		}
		files().assemble(file, handle, order.length);
		return handle;
	}

	private static byte[] book(int size) {
		var content = new byte[size];
		new Random(size).nextBytes(content);
		return content;
	}
}
