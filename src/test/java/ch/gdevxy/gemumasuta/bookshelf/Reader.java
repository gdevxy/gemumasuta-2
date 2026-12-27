package ch.gdevxy.gemumasuta.bookshelf;

import static org.assertj.core.api.Assertions.assertThat;
import static org.awaitility.Awaitility.await;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.user;

import com.jayway.jsonpath.JsonPath;
import java.io.UnsupportedEncodingException;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.time.Duration;
import java.util.Arrays;
import java.util.HexFormat;
import java.util.List;
import java.util.UUID;
import java.util.function.UnaryOperator;
import org.springframework.boot.test.context.TestComponent;
import org.springframework.http.HttpMethod;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.assertj.MockMvcTester;
import org.springframework.test.web.servlet.assertj.MockMvcTester.MockMvcRequestBuilder;
import org.springframework.test.web.servlet.assertj.MvcTestResult;

/** Does over HTTP what the screens do. */
@TestComponent
public class Reader {

	public static final int PIECE = 8 * 1024 * 1024;

	private final MockMvcTester mvc;

	Reader(MockMvcTester mvc) {
		this.mvc = mvc;
	}

	public static String somebody() {
		return UUID.randomUUID().toString();
	}

	public MvcTestResult get(String gm, String path, Object... variables) {
		return ask(gm, HttpMethod.GET, path, request -> request, variables);
	}

	public MvcTestResult delete(String gm, String path) {
		return ask(gm, HttpMethod.DELETE, path, request -> request);
	}

	public MvcTestResult send(String gm, HttpMethod method, String path, String json) {
		return ask(gm, method, path, request -> request.contentType(MediaType.APPLICATION_JSON).content(json));
	}

	public MvcTestResult ask(String gm, HttpMethod method, String path, UnaryOperator<MockMvcRequestBuilder> more, Object... variables) {
		return more.apply(mvc.method(method).uri("/api" + path, variables).with(user(gm)).with(csrf())).exchange();
	}

	public MvcTestResult begin(String gm, byte[] file, String title) {
		return begin(gm, file, title, "fifth-edition", true);
	}

	public MvcTestResult begin(String gm, byte[] file, String title, String game, boolean mine) {
		return announce(gm, title, game, file.length, sha256(file), mine);
	}

	public MvcTestResult announce(String gm, String title, String game, long size, String sha256, boolean mine) {
		return send(gm, HttpMethod.POST, "/books/uploads", """
				{"game": "%s", "title": "%s", "kind": "RULES", "language": null, "size": %d, "sha256": "%s", "mine": %s}"""
				.formatted(game, title, size, sha256, mine));
	}

	public MvcTestResult sendPiece(String gm, String upload, byte[] file, int number) {
		return sendBytes(gm, upload, number, Arrays.copyOfRange(file, number * PIECE, Math.min(file.length, (number + 1) * PIECE)));
	}

	public MvcTestResult sendBytes(String gm, String upload, int number, byte[] piece) {
		return ask(gm, HttpMethod.PUT, "/books/uploads/" + upload + "/pieces/" + number, request -> request.contentType(MediaType.APPLICATION_OCTET_STREAM).content(piece));
	}

	public MvcTestResult finish(String gm, String upload) {
		return ask(gm, HttpMethod.POST, "/books/uploads/" + upload + "/finish", request -> request);
	}

	/** @return an upload that only has to be finished */
	public String upload(String gm, byte[] file, String title) {
		var begun = begin(gm, file, title);
		assertThat(begun).hasStatusOk();
		String upload = read(begun, "$.id");
		List<Integer> wanted = read(begun, "$.wanted");
		wanted.forEach(piece -> assertThat(sendPiece(gm, upload, file, piece)).hasStatusOk());
		return upload;
	}

	/** @return the book, which may not be read yet */
	public String add(String gm, byte[] file, String title) {
		var finished = finish(gm, upload(gm, file, title));
		assertThat(finished).hasStatusOk();
		return read(finished, "$.id");
	}

	public String addAndRead(String gm, byte[] file, String title) {
		var book = add(gm, file, title);
		await().atMost(Duration.ofMinutes(1)).until(() -> !"READING".equals(state(gm, book)));
		return book;
	}

	public String state(String gm, String book) {
		return this.<List<String>>read(get(gm, "/books"), "$.books[?(@.id == '" + book + "')].state").getFirst();
	}

	public MvcTestResult search(String gm, String words) {
		return get(gm, "/books/search?game=fifth-edition&q={words}", words);
	}

	public static <T> T read(MvcTestResult result, String path) {
		try {
			return JsonPath.read(result.getResponse().getContentAsString(StandardCharsets.UTF_8), path);
		} catch (UnsupportedEncodingException e) {
			throw new IllegalStateException(e);
		}
	}

	public static String sha256(byte[] file) {
		try {
			return HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256").digest(file));
		} catch (NoSuchAlgorithmException e) {
			throw new IllegalStateException(e);
		}
	}
}
