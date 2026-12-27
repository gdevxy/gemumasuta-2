package ch.gdevxy.gemumasuta.bookshelf.adapter.out.pdf;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatExceptionOfType;
import static org.awaitility.Awaitility.await;

import ch.gdevxy.gemumasuta.bookshelf.BookPress;
import ch.gdevxy.gemumasuta.bookshelf.PassageKind;
import ch.gdevxy.gemumasuta.bookshelf.domain.BookReader.GaveUpException;
import ch.gdevxy.gemumasuta.bookshelf.domain.BookReader.Inspection;
import ch.gdevxy.gemumasuta.bookshelf.domain.Bookmark;
import ch.gdevxy.gemumasuta.bookshelf.domain.layout.PagePassage;
import ch.gdevxy.gemumasuta.bookshelf.domain.layout.PageText;
import ch.gdevxy.gemumasuta.ruleset.CreatureSigns;
import ch.gdevxy.gemumasuta.ruleset.Rulesets;
import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.time.Duration;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;
import java.util.concurrent.Executors;
import java.util.concurrent.TimeUnit;
import javax.imageio.ImageIO;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;
import org.mockito.Mockito;
import tools.jackson.databind.json.JsonMapper;

/** With the real process that opens files. */
class PdfReaderTest {

	@TempDir
	Path desk;

	private final PdfReader reader = reader("384m", Duration.ofSeconds(40));

	@Test
	void a_book_is_known_by_its_pages_and_bookmarks() throws IOException {
		var book = lay(new BookPress().page("Kettles", "They whistle.").bookmark("Of kettles").page("Ladles", "They do not.").bookmark("Of ladles").print());

		assertThat(reader.inspect(book)).isEqualTo(new Inspection(2, false, List.of(new Bookmark("Of kettles", 1, 0), new Bookmark("Of ladles", 2, 0))));
	}

	@Test
	void a_locked_or_damaged_book_says_so() throws IOException {
		assertThat(reader.inspect(lay(new BookPress().page("Kettles", "Secret.").locked("tea"))).locked()).isTrue();
		assertThat(reader.inspect(lay("%PDF-1.7 nothing".getBytes()))).isEqualTo(Inspection.UNREADABLE);
	}

	@Test
	void pages_come_with_headings_tables_and_creatures() throws IOException {
		var pages = read(new BookPress().page("Kettles", "They whistle.").table(new String[] {"Kettle", "Price"}, new String[] {"Copper", "5"}, new String[] {"Iron", "3"},
				new String[] {"Glass", "9"}).page("Biscuit hound", "Teeth 12", "Legs 4", "Mood hungry").print());

		assertThat(pages.getFirst().passages()).extracting(PagePassage::kind).contains(PassageKind.TEXT, PassageKind.TABLE);
		assertThat(pages.getLast().passages()).singleElement().returns(PassageKind.CREATURE, PagePassage::kind).returns("Biscuit hound", PagePassage::heading);
	}

	@Test
	void a_page_that_lies_on_its_side_is_read_upright() throws IOException {
		var page = read(new BookPress().turned("Kettles whistle on this page too").print()).getFirst();

		assertThat(page.passages().getFirst().text()).isEqualTo("Kettles whistle on this page too");
		assertThat(page.words().getFirst().spot().width()).isGreaterThan(page.words().getFirst().spot().height());
	}

	@Test
	void the_cover_is_a_small_picture() throws IOException {
		var cover = reader.cover(lay(new BookPress().page("Kettles", "They whistle.").print())).orElseThrow();

		assertThat(ImageIO.read(new ByteArrayInputStream(cover)).getHeight()).isLessThanOrEqualTo(900);
	}

	@Test
	void a_white_page_is_no_cover() throws IOException {
		assertThat(reader.cover(lay(new BookPress().blank().print()))).isEmpty();
	}

	@Test
	void one_bad_page_does_not_stop_the_book() throws IOException {
		var pages = read(new BookPress().page("Kettles", "They whistle.").broken().page("Ladles", "They do not.").print());

		assertThat(pages).hasSize(3);
		assertThat(pages.getLast().passages().getFirst().heading()).isEqualTo("Ladles");
	}

	@Test
	void a_page_that_swells_when_it_is_opened_does_not_stop_the_book() throws IOException {
		var book = lay(new BookPress().page("Kettles", "They whistle.").swelling(300).page("Ladles", "They do not.").print());
		assertThat(Files.size(book)).isLessThan(2_000_000);

		try (var reading = reader("64m", Duration.ofSeconds(40)).read(book, 1, List.of())) {
			assertThat(reading.next().number()).isEqualTo(1);
			assertThat(reading.next().passages()).isEmpty();
			assertThat(reading.next().passages().getFirst().heading()).isEqualTo("Ladles");
		}
	}

	@Test
	void a_reader_without_enough_memory_ends_alone() throws IOException {
		var book = lay(new BookPress().page("Kettles", "They whistle.").print());

		assertThatExceptionOfType(GaveUpException.class).isThrownBy(() -> reader("4m", Duration.ofSeconds(40)).read(book, 1, List.of()));
	}

	@Test
	void whoever_takes_too_long_is_stopped() throws IOException {
		var book = lay(new BookPress().page("Kettles", "They whistle.").print());

		assertThatExceptionOfType(GaveUpException.class).isThrownBy(() -> reader("384m", Duration.ofMillis(1)).read(book, 1, List.of()));
	}

	@Test
	void a_book_that_arrives_waits_for_the_page_that_is_read_and_goes_before_the_next() throws Exception {
		var book = lay(new BookPress().page("Kettles", "They whistle.").page("Ladles", "They do not.").print());
		try (var threads = Executors.newVirtualThreadPerTaskExecutor()) {
			var reading = reader.read(book, 1, List.of());
			assertThat(reading.isInTheWay()).isFalse();
			var arriving = threads.submit(() -> reader.inspect(book));
			await().atMost(Duration.ofSeconds(10)).until(reading::isInTheWay);
			assertThat(arriving.isDone()).isFalse();

			reading.close();

			assertThat(arriving.get(30, TimeUnit.SECONDS).pages()).isEqualTo(2);
		}
		assertThat(processes()).isEmpty();
	}

	@Test
	void a_book_that_was_taken_away_keeps_nobody_waiting() {
		var gone = desk.resolve("gone.pdf");

		assertThatExceptionOfType(GaveUpException.class).isThrownBy(() -> reader.read(gone, 1, List.of())).withMessageContaining("ended");
	}

	@Test
	void somebody_who_failed_makes_room_for_the_next() throws IOException {
		var book = lay(new BookPress().page("Kettles", "They whistle.").print());
		var hasty = reader("384m", Duration.ofMillis(1));

		for (int attempt = 0; attempt < 3; attempt++) {
			assertThat(hasty.inspect(book)).isEqualTo(Inspection.UNREADABLE);
			assertThatExceptionOfType(GaveUpException.class).isThrownBy(() -> hasty.read(book, 1, List.of()));
		}
	}

	@Test
	void a_reader_that_is_stopped_leaves_no_temporary_files() throws IOException {
		var book = lay(new BookPress().page("Kettles", "They whistle.").swelling(20).page("Ladles", "They do not.").print());

		try (var reading = reader.read(book, 1, List.of())) {
			reading.next();
		}

		try (var left = Files.list(desk)) {
			assertThat(left).containsExactly(book);
		}
	}

	private static List<ProcessHandle> processes() {
		return ProcessHandle.current().children().filter(ProcessHandle::isAlive).toList();
	}

	private List<PageText> read(byte[] content) throws IOException {
		var book = lay(content);
		var pages = new ArrayList<PageText>();
		int last = reader.inspect(book).pages();
		try (var reading = reader.read(book, 1, List.of())) {
			for (int page = 1; page <= last; page++) {
				pages.add(reading.next());
			}
		}
		return pages;
	}

	private Path lay(byte[] content) throws IOException {
		return Files.write(desk.resolve("book" + Arrays.hashCode(content) + ".pdf"), content);
	}

	private static PdfReader reader(String memory, Duration patience) {
		var rulesets = Mockito.mock(Rulesets.class);
		Mockito.when(rulesets.creatureSigns()).thenReturn(List.of(new CreatureSigns(List.of("Teeth \\d+", "Legs \\d+", "Mood \\w+"), 3)));
		return new PdfReader(new ReaderSettings(memory, patience), rulesets, JsonMapper.builder().build());
	}
}
