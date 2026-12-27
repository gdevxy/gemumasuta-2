package ch.gdevxy.gemumasuta.bookshelf.application;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

import ch.gdevxy.gemumasuta.bookshelf.domain.BookFiles;
import ch.gdevxy.gemumasuta.bookshelf.domain.StoredFiles;
import ch.gdevxy.gemumasuta.bookshelf.domain.StoredFiles.Discarded;
import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.time.Duration;
import java.util.List;
import java.util.UUID;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;

/** The disk of the service is small, whatever is waiting. */
class DeskTest {

	private static final int SIZE = 10;

	@TempDir
	Path place;

	private final BookFiles files = mock();
	private Desk desk;

	@BeforeEach
	void a_desk() throws IOException {
		when(files.read(any(), anyLong(), anyLong())).thenAnswer(_ -> new ByteArrayInputStream(new byte[SIZE]));
		desk = desk();
	}

	@AfterEach
	void clear() throws IOException {
		desk.clearAll();
	}

	@Test
	void many_books_that_wait_do_not_fill_the_disk() throws IOException {
		for (int book = 0; book < 10; book++) {
			desk.layDown(desk.copy(UUID.randomUUID(), SIZE));
			assertThat(copies()).hasSizeLessThanOrEqualTo(2);
		}
	}

	@Test
	void the_book_that_is_read_stays_while_others_arrive() throws IOException {
		var read = desk.open(UUID.randomUUID(), SIZE);
		for (int book = 0; book < 5; book++) {
			desk.layDown(desk.copy(UUID.randomUUID(), SIZE));
			assertThat(read).exists();
		}

		var next = desk.open(UUID.randomUUID(), SIZE);

		assertThat(next).exists();
		assertThat(copies()).hasSize(2);
	}

	@Test
	void a_book_nobody_has_any_more_is_off_the_desk() {
		var file = UUID.randomUUID();
		var copy = desk.open(file, SIZE);
		StoredFiles stored = mock();
		when(stored.discarded()).thenReturn(List.of(new Discarded(file, null)));

		new Disposal(stored, files, desk).clear();

		assertThat(copy).doesNotExist();
	}

	@Test
	void what_somebody_left_behind_who_was_stopped_is_cleared_and_what_others_use_is_not() throws IOException {
		var used = desk.open(UUID.randomUUID(), SIZE);
		var left = Files.createDirectories(place.resolve("gemumasuta-books1/scraps1"));
		Files.createFile(place.resolve("gemumasuta-books1/in-use"));
		Files.write(place.resolve("gemumasuta-books1/old.pdf"), new byte[SIZE]);
		var other = Files.createDirectories(place.resolve("something-else"));

		desk().clearAll();

		assertThat(left.getParent()).doesNotExist();
		assertThat(used).exists();
		assertThat(other).exists();
	}

	private Desk desk() throws IOException {
		return new Desk(files, new BookshelfSettings(place, Duration.ZERO, Duration.ZERO, Duration.ZERO, Duration.ZERO));
	}

	private List<Path> copies() throws IOException {
		try (var all = Files.walk(place)) {
			return all.filter(file -> file.toString().endsWith(".pdf")).toList();
		}
	}
}
