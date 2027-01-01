package ch.gdevxy.gemumasuta.bookshelf.adapter.in.web;

import static ch.gdevxy.gemumasuta.bookshelf.Reader.PIECE;
import static ch.gdevxy.gemumasuta.bookshelf.Reader.read;
import static ch.gdevxy.gemumasuta.bookshelf.Reader.sha256;
import static ch.gdevxy.gemumasuta.bookshelf.Reader.somebody;
import static org.assertj.core.api.Assertions.assertThat;

import ch.gdevxy.gemumasuta.bookshelf.BookPress;
import ch.gdevxy.gemumasuta.bookshelf.BookshelfTest;
import ch.gdevxy.gemumasuta.bookshelf.Reader;
import ch.gdevxy.gemumasuta.bookshelf.application.Arrivals;
import ch.gdevxy.gemumasuta.bookshelf.domain.BookFiles;
import ch.gdevxy.gemumasuta.bookshelf.domain.StoredFiles;
import ch.gdevxy.gemumasuta.bookshelf.domain.StoredFiles.Discarded;
import ch.gdevxy.gemumasuta.shared.GmId;
import java.io.ByteArrayInputStream;
import java.io.FilterInputStream;
import java.io.IOException;
import java.io.InputStream;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.time.Instant;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;
import java.util.UUID;
import java.util.concurrent.Callable;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import java.util.concurrent.TimeUnit;
import java.util.stream.IntStream;
import java.util.stream.Stream;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpMethod;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.test.web.servlet.assertj.MvcTestResult;

@BookshelfTest
class UploadApiTest {

	@Autowired
	Reader reader;
	@Autowired
	Arrivals arrivals;
	@Autowired
	BookFiles files;
	@Autowired
	JdbcClient jdbc;
	@Autowired
	StoredFiles stored;

	private String gm;
	private String stranger;

	@BeforeEach
	void two_game_masters() {
		gm = somebody();
		stranger = somebody();
	}

	@Test
	void a_large_book_arrives_in_pieces_and_goes_on_where_it_stopped() throws Exception {
		var file = large();
		var begun = reader.begin(gm, file, "Heavy kettles");
		assertThat(begun).hasStatusOk();
		assertThat(UploadApiTest.<Integer>field(begun, "$.pieceSize")).isEqualTo(PIECE);
		assertThat(UploadApiTest.<List<Integer>>field(begun, "$.wanted")).containsExactly(0, 1, 2);
		String upload = field(begun, "$.id");

		assertThat(UploadApiTest.<List<Integer>>field(reader.sendPiece(gm, upload, file, 1), "$.wanted")).containsExactly(0, 2);
		assertThat(reader.finish(gm, upload)).hasStatus(HttpStatus.CONFLICT);
		var again = reader.begin(gm, file, "Heavy kettles, second try");
		assertThat(UploadApiTest.<String>field(again, "$.id")).isEqualTo(upload);
		assertThat(UploadApiTest.<List<Integer>>field(again, "$.wanted")).containsExactly(0, 2);
		assertThat(UploadApiTest.<List<String>>field(reader.get(gm, "/books/uploads"), "$[*].title")).containsExactly("Heavy kettles, second try");
		reader.sendPiece(gm, upload, file, 2);
		reader.sendPiece(gm, upload, file, 0);
		var finished = reader.finish(gm, upload);

		assertThat(finished).hasStatusOk();
		assertThat(UploadApiTest.<List<Object>>field(reader.get(gm, "/books/uploads"), "$")).isEmpty();
		var part = reader.ask(gm, HttpMethod.GET, "/books/" + field(finished, "$.id") + "/file",
				request -> request.header(HttpHeaders.RANGE, "bytes=" + (PIECE - 5) + "-" + (PIECE + 4)));
		assertThat(part.getResponse().getContentAsByteArray()).isEqualTo(Arrays.copyOfRange(file, PIECE - 5, PIECE + 5));
	}

	@Test
	void slow_lines_of_some_keep_nobody_else_waiting() throws Exception {
		var file = small();
		var slow = new CountDownLatch(8);
		var goOn = new CountDownLatch(1);
		try (var lines = Executors.newVirtualThreadPerTaskExecutor(); AutoCloseable _ = goOn::countDown) {
			var sending = new ArrayList<Future<?>>();
			for (var who : List.of(somebody(), somebody())) {
				var upload = UUID.fromString(field(reader.begin(who, file, "Kettles"), "$.id"));
				for (int i = 0; i < 4; i++) {
					sending.add(lines.submit(() -> arrivals.receive(new GmId(UUID.fromString(who)), upload, 0, stopping(file, slow, goOn))));
				}
			}
			assertThat(slow.await(10, TimeUnit.SECONDS)).isTrue();

			String upload = field(reader.begin(gm, file, "Kettles"), "$.id");
			var arrived = lines.submit(() -> reader.sendPiece(gm, upload, file, 0));

			assertThat(arrived.get(10, TimeUnit.SECONDS)).hasStatusOk();
			goOn.countDown();
			for (var one : sending) {
				one.get(10, TimeUnit.SECONDS);
			}
		}
	}

	private static InputStream stopping(byte[] file, CountDownLatch slow, CountDownLatch goOn) {
		return new FilterInputStream(new ByteArrayInputStream(file)) {

			private boolean hasStopped;

			@Override
			public int read(byte[] into, int from, int most) throws IOException {
				if (!hasStopped) {
					hasStopped = true;
					slow.countDown();
					try {
						goOn.await();
					} catch (InterruptedException e) {
						throw new IOException(e);
					}
				}
				return super.read(into, from, most);
			}
		};
	}

	@Test
	void other_bytes_than_announced_are_refused_and_forgotten() {
		var file = small();
		var other = file.clone();
		other[other.length / 2] ^= 1;
		String upload = field(reader.begin(gm, file, "Kettles"), "$.id");
		reader.sendBytes(gm, upload, 0, other);

		assertThat(reader.finish(gm, upload)).hasStatus(HttpStatus.UNPROCESSABLE_CONTENT);

		assertThat(UploadApiTest.<List<Object>>field(reader.get(gm, "/books/uploads"), "$")).isEmpty();
		assertThat(UploadApiTest.<List<Object>>field(reader.get(gm, "/books"), "$.books")).isEmpty();
	}

	@Test
	void a_piece_of_the_wrong_size_is_refused() {
		var file = small();
		String upload = field(reader.begin(gm, file, "Kettles"), "$.id");

		assertThat(reader.sendBytes(gm, upload, 0, Arrays.copyOf(file, file.length - 1))).hasStatus(HttpStatus.UNPROCESSABLE_CONTENT);
		assertThat(reader.sendBytes(gm, upload, 0, Arrays.copyOf(file, file.length + 1))).hasStatus(HttpStatus.UNPROCESSABLE_CONTENT);
		assertThat(reader.sendBytes(gm, upload, 1, file)).hasStatus(HttpStatus.UNPROCESSABLE_CONTENT);
		assertThat(UploadApiTest.<List<Integer>>field(reader.get(gm, "/books/uploads"), "$[0].wanted")).containsExactly(0);
	}

	@Test
	void what_is_no_readable_book_is_refused_with_a_reason() {
		assertThat(refusal("Only text".getBytes(StandardCharsets.UTF_8))).contains("not a PDF");
		assertThat(refusal("%PDF-1.7 and then nothing".getBytes(StandardCharsets.UTF_8))).contains("cannot be opened");
		assertThat(refusal(new BookPress().page("Secret kettles", "Nobody may know.").locked("tea"))).contains("password");
	}

	@Test
	void what_cannot_be_a_book_is_refused_before_it_is_sent() {
		var hash = "a".repeat(64);
		assertThat(reader.announce(gm, "Kettles", "fifth-edition", 10, hash, false)).hasStatus(HttpStatus.UNPROCESSABLE_CONTENT);
		assertThat(reader.announce(gm, "Kettles", "fifth-edition", 301L * 1024 * 1024, hash, true)).hasStatus(HttpStatus.UNPROCESSABLE_CONTENT);
		assertThat(reader.announce(gm, "Kettles", "fifth-edition", 10, "../etc", true)).hasStatus(HttpStatus.UNPROCESSABLE_CONTENT);
		assertThat(reader.announce(gm, " ", "fifth-edition", 10, hash, true)).hasStatus(HttpStatus.UNPROCESSABLE_CONTENT);
		assertThat(reader.announce(gm, "Kettles", "chess", 10, hash, true)).hasStatus(HttpStatus.NOT_FOUND);
	}

	@Test
	void the_same_book_is_not_added_twice() {
		var file = small();
		reader.add(gm, file, "Kettles");

		assertThat(reader.begin(gm, file, "Kettles again")).hasStatus(HttpStatus.CONFLICT);
	}

	@Test
	void a_known_book_is_shared_only_after_its_holder_showed_pieces_of_it() {
		var file = large(5);
		reader.add(gm, file, "Kettles");

		var begun = reader.begin(stranger, file, "My kettles");
		List<Integer> wanted = field(begun, "$.wanted");
		String upload = field(begun, "$.id");
		assertThat(wanted).hasSize(3);
		assertThat(reader.finish(stranger, upload)).hasStatus(HttpStatus.CONFLICT);
		assertThat(UploadApiTest.<List<Object>>field(reader.get(stranger, "/books"), "$.books")).isEmpty();

		var guessed = Arrays.copyOfRange(file, wanted.getFirst() * PIECE, Math.min(file.length, (wanted.getFirst() + 1) * PIECE));
		guessed[guessed.length - 1] ^= 1;
		assertThat(reader.sendBytes(stranger, upload, wanted.getFirst(), guessed)).hasStatus(HttpStatus.UNPROCESSABLE_CONTENT);
		int unasked = IntStream.range(0, 5).filter(piece -> !wanted.contains(piece)).findFirst().orElseThrow();
		assertThat(UploadApiTest.<List<Integer>>field(reader.sendPiece(stranger, upload, file, unasked), "$.wanted")).isEqualTo(wanted);
		wanted.forEach(piece -> assertThat(reader.sendPiece(stranger, upload, file, piece)).hasStatusOk());

		assertThat(reader.finish(stranger, upload)).hasStatusOk();
		assertThat(stored(file)).isOne();
	}

	@Test
	void when_the_known_file_goes_the_whole_book_is_wanted() {
		var file = large(5);
		var book = reader.add(gm, file, "Kettles");
		String upload = field(reader.begin(stranger, file, "My kettles"), "$.id");

		reader.delete(gm, "/books/" + book);

		assertThat(UploadApiTest.<List<Integer>>field(reader.get(stranger, "/books/uploads"), "$[0].wanted")).containsExactly(0, 1, 2, 3, 4);
		IntStream.range(0, 5).forEach(piece -> reader.sendPiece(stranger, upload, file, piece));
		assertThat(reader.finish(stranger, upload)).hasStatusOk();
	}

	@Test
	void the_file_goes_with_its_last_owner() {
		var file = small();
		var mine = reader.addAndRead(gm, file, "Kettles");
		var theirs = reader.add(stranger, file, "Kettles");
		var id = jdbc.sql("SELECT id FROM bookshelf.file WHERE sha256 = :sha256").param("sha256", sha256(file)).query(UUID.class).single();

		reader.delete(gm, "/books/" + mine);
		assertThat(reader.get(stranger, "/books/" + theirs + "/file")).hasStatusOk();
		reader.delete(stranger, "/books/" + theirs);

		assertThat(stored(file)).isZero();
		assertThat(jdbc.sql("SELECT count(*) FROM bookshelf.passage WHERE file_id = :id").param("id", id).query(Integer.class).single()).isZero();
		assertThat(jdbc.sql("SELECT count(*) FROM bookshelf.word WHERE file_id = :id").param("id", id).query(Integer.class).single()).isZero();
		assertThat(files.cover(id)).isEmpty();
		assertThat(jdbc.sql("SELECT count(*) FROM bookshelf.discarded WHERE file_id = :id AND NOT deleted").param("id", id).query(Integer.class).single()).isZero();
	}

	@Test
	void a_stranger_cannot_touch_an_upload() {
		var file = small();
		String upload = field(reader.begin(gm, file, "Kettles"), "$.id");

		assertThat(UploadApiTest.<List<Object>>field(reader.get(stranger, "/books/uploads"), "$")).isEmpty();
		assertThat(reader.sendPiece(stranger, upload, file, 0)).hasStatus(HttpStatus.NOT_FOUND);
		assertThat(reader.finish(stranger, upload)).hasStatus(HttpStatus.NOT_FOUND);
		assertThat(reader.delete(stranger, "/books/uploads/" + upload)).hasStatus(HttpStatus.NOT_FOUND);
		assertThat(UploadApiTest.<List<Integer>>field(reader.get(gm, "/books/uploads"), "$[0].wanted")).containsExactly(0);
	}

	@Test
	void an_upload_can_be_given_up() {
		String upload = field(reader.begin(gm, small(), "Kettles"), "$.id");

		assertThat(reader.delete(gm, "/books/uploads/" + upload)).hasStatus(HttpStatus.NO_CONTENT);
		assertThat(UploadApiTest.<List<Object>>field(reader.get(gm, "/books/uploads"), "$")).isEmpty();
	}

	@Test
	void an_upload_nobody_goes_on_with_is_forgotten_after_a_week() {
		reader.begin(gm, small(), "Kettles");

		arrivals.clearOld(Instant.now().plus(Duration.ofDays(7)).minusSeconds(60));
		assertThat(UploadApiTest.<List<Object>>field(reader.get(gm, "/books/uploads"), "$")).hasSize(1);
		arrivals.clearOld(Instant.now().plus(Duration.ofDays(7)).plusSeconds(60));
		assertThat(UploadApiTest.<List<Object>>field(reader.get(gm, "/books/uploads"), "$")).isEmpty();
	}

	@Test
	void a_shelf_holds_forty_books_with_those_on_their_way() {
		IntStream.range(0, 40).forEach(book -> assertThat(reader.announce(gm, "Kettles " + book, "fifth-edition", 10, sha256(new byte[] {(byte) book}), true)).hasStatusOk());

		assertThat(reader.announce(gm, "One too many", "fifth-edition", 10, "f".repeat(64), true)).hasStatus(HttpStatus.UNPROCESSABLE_CONTENT);
	}

	@Test
	void finishing_twice_at_once_brings_one_book() {
		var file = small();
		var upload = reader.upload(gm, file, "Kettles");

		var statuses = atOnce(IntStream.range(0, 6).<Callable<Integer>>mapToObj(_ -> () -> reader.finish(gm, upload).getResponse().getStatus()).toList());

		assertThat(statuses).containsOnly(200);
		assertThat(UploadApiTest.<List<Object>>field(reader.get(gm, "/books"), "$.books")).hasSize(1);
	}

	@Test
	void whoever_finishes_again_because_the_answer_was_lost_gets_the_book() {
		var file = small();
		var upload = reader.upload(gm, file, "Kettles");
		var book = UploadApiTest.<String>field(reader.finish(gm, upload), "$.id");

		var again = reader.finish(gm, upload);

		assertThat(again).hasStatusOk();
		assertThat(UploadApiTest.<String>field(again, "$.id")).isEqualTo(book);
		assertThat(reader.finish(stranger, upload)).hasStatus(HttpStatus.NOT_FOUND);
		reader.delete(gm, "/books/" + book);
		assertThat(reader.finish(gm, upload)).hasStatus(HttpStatus.NOT_FOUND);
	}

	@Test
	void whoever_was_stopped_while_finishing_blocks_nobody_for_long() {
		var file = small();
		var upload = reader.upload(gm, file, "Kettles");
		jdbc.sql("UPDATE bookshelf.upload SET finishing_turn = gen_random_uuid(), finishing_expires = now() + interval '1 second' WHERE id = :id")
				.param("id", UUID.fromString(upload)).update();

		assertThat(reader.finish(gm, upload)).hasStatusOk();
	}

	@Test
	void a_conflict_says_what_kind_it_is() {
		var file = small();
		String upload = field(reader.begin(gm, file, "Kettles"), "$.id");
		assertThat(UploadApiTest.<String>field(reader.finish(gm, upload), "$.reason")).isEqualTo("PIECES_MISSING");
		reader.sendPiece(gm, upload, file, 0);
		reader.finish(gm, upload);

		assertThat(UploadApiTest.<String>field(reader.begin(gm, file, "Kettles"), "$.reason")).isEqualTo("ALREADY_THERE");
	}

	@Test
	void a_file_on_a_shelf_is_never_thrown_away_by_mistake() {
		var file = small();
		reader.addAndRead(gm, file, "Kettles");
		var id = jdbc.sql("SELECT id FROM bookshelf.file WHERE sha256 = :sha256").param("sha256", sha256(file)).query(UUID.class).single();

		stored.discard(new Discarded(id, null));

		assertThat(stored.discarded()).isEmpty();
	}

	@Test
	void several_who_bring_the_same_new_book_at_once_share_one_file() {
		var file = small();
		var people = Stream.generate(Reader::somebody).limit(5).toList();
		var uploads = people.stream().map(person -> reader.upload(person, file, "Kettles")).toList();

		var statuses = atOnce(IntStream.range(0, 5).<Callable<Integer>>mapToObj(at -> () -> reader.finish(people.get(at), uploads.get(at)).getResponse().getStatus()).toList());

		assertThat(statuses).containsOnly(200);
		assertThat(stored(file)).isOne();
		people.forEach(person -> assertThat(reader.get(person, "/books/" + field(reader.get(person, "/books"), "$.books[0].id") + "/file")).hasStatusOk());
	}

	@Test
	void whoever_adds_a_book_while_its_last_owner_removes_it_has_it_or_is_asked_for_it() {
		for (int round = 0; round < 12; round++) {
			var file = small();
			var owner = somebody();
			var newcomer = somebody();
			var book = reader.add(owner, file, "Kettles");
			var upload = reader.upload(newcomer, file, "Kettles");

			var statuses = atOnce(List.of(() -> reader.delete(owner, "/books/" + book).getResponse().getStatus(), () -> reader.finish(newcomer, upload).getResponse().getStatus()));

			assertThat(statuses.getFirst()).isEqualTo(204);
			if (statuses.getLast() == 200) {
				assertThat(reader.get(newcomer, "/books/" + field(reader.get(newcomer, "/books"), "$.books[0].id") + "/file")).hasStatusOk();
			} else {
				assertThat(statuses.getLast()).isEqualTo(409);
				assertThat(UploadApiTest.<List<Integer>>field(reader.get(newcomer, "/books/uploads"), "$[0].wanted")).containsExactly(0);
			}
		}
	}

	@Test
	void giving_up_while_it_is_finished_leaves_nothing_behind() {
		for (int round = 0; round < 8; round++) {
			var file = small();
			var upload = reader.upload(gm, file, "Kettles");

			var statuses = atOnce(List.of(() -> reader.finish(gm, upload).getResponse().getStatus(), () -> reader.delete(gm, "/books/uploads/" + upload).getResponse().getStatus()));

			assertThat(statuses.getFirst()).isIn(200, 404);
			assertThat(stored(file)).isEqualTo(statuses.getFirst() == 200 ? 1 : 0);
			assertThat(jdbc.sql("SELECT count(*) FROM bookshelf.discarded WHERE NOT deleted").query(Integer.class).single()).isZero();
		}
		assertThat(jdbc.sql("SELECT count(*) FROM bookshelf.upload WHERE gm_id = :gm").param("gm", UUID.fromString(gm)).query(Integer.class).single()).isZero();
	}

	private String refusal(byte[] file) {
		var refused = reader.finish(gm, reader.upload(gm, file, "Kettles"));
		assertThat(refused).hasStatus(HttpStatus.UNPROCESSABLE_CONTENT);
		return field(refused, "$.detail");
	}

	private static List<Integer> atOnce(List<Callable<Integer>> actions) {
		try (var threads = Executors.newVirtualThreadPerTaskExecutor()) {
			var answers = new ArrayList<Integer>();
			for (Future<Integer> answer : threads.invokeAll(actions)) {
				answers.add(answer.get());
			}
			return answers;
		} catch (Exception e) {
			throw new IllegalStateException(e);
		}
	}

	private int stored(byte[] file) {
		return jdbc.sql("SELECT count(*) FROM bookshelf.file WHERE sha256 = :sha256").param("sha256", sha256(file)).query(Integer.class).single();
	}

	private static byte[] small() {
		return new BookPress().page("Kettle " + UUID.randomUUID(), "It whistles.").print();
	}

	private static byte[] large() {
		return large(3);
	}

	private static byte[] large(int pieces) {
		return new BookPress().page("Kettle " + UUID.randomUUID(), "It is heavy.").heavy(8 * pieces - 4).print();
	}

	private static <T> T field(MvcTestResult result, String path) {
		return read(result, path);
	}
}
