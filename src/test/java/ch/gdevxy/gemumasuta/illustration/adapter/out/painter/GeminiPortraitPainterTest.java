package ch.gdevxy.gemumasuta.illustration.adapter.out.painter;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.assertj.core.api.Assertions.catchThrowableOfType;

import ch.gdevxy.gemumasuta.illustration.application.IllustrationSettings;
import ch.gdevxy.gemumasuta.illustration.domain.ImageFormat;
import ch.gdevxy.gemumasuta.illustration.domain.PaintingFailedException;
import com.google.genai.Client;
import com.google.genai.types.HttpOptions;
import com.google.genai.types.HttpRetryOptions;
import com.sun.net.httpserver.HttpServer;
import java.io.IOException;
import java.io.UncheckedIOException;
import java.net.InetAddress;
import java.net.InetSocketAddress;
import java.net.ServerSocket;
import java.nio.charset.StandardCharsets;
import java.nio.file.Path;
import java.time.Duration;
import java.util.Base64;
import java.util.List;
import java.util.concurrent.CompletableFuture;
import java.util.concurrent.TimeUnit;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.junit.jupiter.params.provider.ValueSource;
import org.springframework.ai.google.genai.image.GoogleGenAiImageConnectionDetails;
import org.springframework.ai.google.genai.image.GoogleGenAiImageModel;
import org.springframework.ai.google.genai.image.GoogleGenAiImageOptions;
import org.springframework.ai.image.Image;
import org.springframework.ai.image.ImageGeneration;
import org.springframework.ai.image.ImageModel;
import org.springframework.ai.image.ImageResponse;
import org.springframework.boot.test.system.CapturedOutput;
import org.springframework.boot.test.system.OutputCaptureExtension;

@ExtendWith(OutputCaptureExtension.class)
class GeminiPortraitPainterTest {

	private static final int PORT_NOBODY_LISTENS_ON = 1;

	@ParameterizedTest
	@ValueSource(strings = {"", " ", "not-configured"})
	void without_a_key_there_is_no_painter(String key) {
		assertThat(painter(answering("x"), key).isAvailable()).isFalse();
	}

	@ParameterizedTest
	@CsvSource({"'\u0089PNG\r\n rest',PNG", "'\u00FF\u00D8\u00FF rest',JPEG", "RIFF1234WEBPrest,WEBP"})
	void the_format_is_read_from_the_picture_itself(String content, ImageFormat format) {
		var painting = painter(answering(content), "key").paint("someone");

		assertThat(painting.format()).isEqualTo(format);
		assertThat(painting.content()).isEqualTo(content.getBytes(StandardCharsets.ISO_8859_1));
	}

	@Test
	void anything_but_a_picture_is_a_failure_the_gm_can_understand() {
		assertThatThrownBy(() -> painter(answering("<svg onload='x'/>"), "key").paint("someone"))
				.isInstanceOf(PaintingFailedException.class).hasMessageContaining("returned no picture");
		assertThatThrownBy(() -> painter(prompt -> new ImageResponse(List.of()), "key").paint("someone"))
				.isInstanceOf(PaintingFailedException.class).hasMessageContaining("returned no picture");
	}

	@Test
	void a_provider_that_stalls_is_hung_up_on(CapturedOutput output) throws Exception {
		try (var provider = new ServerSocket(0, 5, InetAddress.getLoopbackAddress())) {
			var hungUp = CompletableFuture.supplyAsync(() -> readUntilClosed(provider));

			assertThatThrownBy(() -> paintWith(modelAt(provider.getLocalPort()), Duration.ofMillis(500)))
					.isInstanceOfSatisfying(PaintingFailedException.class, failure -> assertThat(failure.isFree()).isFalse())
					.hasMessage("The painter did not answer. Try again in a moment.");

			assertThat(hungUp.get(5, TimeUnit.SECONDS)).contains("a tired foreman");
		}
		assertThat(output).doesNotContain("a tired foreman");
	}

	@Test
	void a_refusal_is_free_and_is_logged_without_its_text(CapturedOutput output) throws Exception {
		assertThat(failureWhenAnswering(400).isFree()).isTrue();

		assertThat(output).contains("400").doesNotContain("a tired foreman", "Exception:");
	}

	@Test
	void a_provider_that_breaks_may_have_done_the_work() throws Exception {
		assertThat(failureWhenAnswering(501).isFree()).isFalse();
	}

	@Test
	void a_provider_that_cannot_be_reached_is_free() {
		assertThatThrownBy(() -> paintWith(modelAt(PORT_NOBODY_LISTENS_ON), Duration.ofSeconds(20)))
				.isInstanceOfSatisfying(PaintingFailedException.class, failure -> assertThat(failure.isFree()).isTrue());
	}

	private static PaintingFailedException failureWhenAnswering(int status) throws IOException {
		var provider = HttpServer.create(new InetSocketAddress(InetAddress.getLoopbackAddress(), 0), 0);
		provider.createContext("/", exchange -> {
			var body = "{\"error\":{\"code\":%d,\"status\":\"SOME_STATUS\",\"message\":\"No: a tired foreman\"}}".formatted(status)
					.getBytes(StandardCharsets.UTF_8);
			exchange.sendResponseHeaders(status, body.length);
			exchange.getResponseBody().write(body);
			exchange.close();
		});
		provider.start();
		try {
			return catchThrowableOfType(PaintingFailedException.class,
					() -> paintWith(modelAt(provider.getAddress().getPort()), Duration.ofSeconds(20)));
		} finally {
			provider.stop(0);
		}
	}

	private static String readUntilClosed(ServerSocket provider) {
		try (var connection = provider.accept()) {
			return new String(connection.getInputStream().readAllBytes(), StandardCharsets.UTF_8);
		} catch (IOException e) {
			throw new UncheckedIOException(e);
		}
	}

	/** Asks only once, because the client pauses for a random time before it tries again. */
	private static ImageModel modelAt(int port) {
		var once = HttpOptions.builder().baseUrl("http://127.0.0.1:" + port).retryOptions(HttpRetryOptions.builder().attempts(1).build()).build();
		var client = Client.builder().apiKey("key").httpOptions(once).build();
		return new GoogleGenAiImageModel(GoogleGenAiImageConnectionDetails.builder().genAiClient(client).build(),
				GoogleGenAiImageOptions.builder().model("some-model").build());
	}

	private static void paintWith(ImageModel model, Duration timeout) {
		new GeminiPortraitPainter(model, new IllustrationSettings(Path.of("unused"), 1, 1, timeout), "key").paint("a tired foreman");
	}

	private static GeminiPortraitPainter painter(ImageModel model, String key) {
		return new GeminiPortraitPainter(model, new IllustrationSettings(Path.of("unused"), 1, 1, Duration.ofSeconds(20)), key);
	}

	private static ImageModel answering(String content) {
		var encoded = Base64.getEncoder().encodeToString(content.getBytes(StandardCharsets.ISO_8859_1));
		return prompt -> new ImageResponse(List.of(new ImageGeneration(new Image(null, encoded))));
	}
}
