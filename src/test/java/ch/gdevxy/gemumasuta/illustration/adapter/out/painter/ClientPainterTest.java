package ch.gdevxy.gemumasuta.illustration.adapter.out.painter;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.assertj.core.api.Assertions.catchThrowableOfType;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import ch.gdevxy.gemumasuta.illustration.application.IllustrationSettings;
import ch.gdevxy.gemumasuta.illustration.domain.ImageFormat;
import ch.gdevxy.gemumasuta.illustration.domain.PaintingFailedException;
import ch.gdevxy.gemumasuta.illustration.domain.PortraitPainter;
import ch.gdevxy.gemumasuta.provider.AiAccess;
import ch.gdevxy.gemumasuta.provider.AiClient;
import ch.gdevxy.gemumasuta.provider.AiProvider;
import ch.gdevxy.gemumasuta.provider.Job;
import ch.gdevxy.gemumasuta.provider.Trouble;
import ch.gdevxy.gemumasuta.provider.adapter.out.gemini.LocalGemini;
import ch.gdevxy.gemumasuta.provider.adapter.out.openai.LocalOpenAi;
import ch.gdevxy.gemumasuta.provider.domain.ApiKey;
import ch.gdevxy.gemumasuta.shared.GmId;
import com.sun.net.httpserver.HttpServer;
import java.io.IOException;
import java.io.UncheckedIOException;
import java.net.InetAddress;
import java.net.InetSocketAddress;
import java.net.ServerSocket;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.util.ArrayList;
import java.util.Base64;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import java.util.concurrent.CompletableFuture;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.TimeUnit;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.junit.jupiter.params.provider.EnumSource;
import org.springframework.ai.image.Image;
import org.springframework.ai.image.ImageGeneration;
import org.springframework.ai.image.ImageModel;
import org.springframework.ai.image.ImageResponse;
import org.springframework.boot.test.system.CapturedOutput;
import org.springframework.boot.test.system.OutputCaptureExtension;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

@ExtendWith(OutputCaptureExtension.class)
class ClientPainterTest {

	private static final GmId GM = new GmId(UUID.randomUUID());
	private static final int PORT_NOBODY_LISTENS_ON = 1;
	private static final Duration PLENTY = Duration.ofSeconds(20);
	private static final String DESCRIPTION = "a tired foreman";
	private static final String JPEG = "\u00FF\u00D8\u00FF rest";

	private final AiAccess access = mock();
	private final AiClient client = mock();

	@Test
	void without_a_key_there_is_no_painter() {
		when(access.open(GM, Job.PAINTING)).thenReturn(Optional.empty());
		when(access.open(GM, AiProvider.OPENAI)).thenReturn(Optional.empty());

		assertThat(painters(PLENTY).of(GM, null)).isEmpty();
		assertThat(painters(PLENTY).of(GM, AiProvider.OPENAI)).isEmpty();
	}

	@Test
	void the_key_chosen_for_painting_paints_unless_another_one_is_wanted() {
		var other = mock(AiClient.class);
		when(access.open(GM, Job.PAINTING)).thenReturn(Optional.of(client));
		when(access.open(GM, AiProvider.OPENAI)).thenReturn(Optional.of(other));

		painters(PLENTY).of(GM, null).orElseThrow().close();
		verify(client).close();

		painters(PLENTY).of(GM, AiProvider.OPENAI).orElseThrow().close();
		verify(other).close();
	}

	@ParameterizedTest
	@CsvSource({"'\u0089PNG\r\n rest',PNG", "'\u00FF\u00D8\u00FF rest',JPEG", "RIFF1234WEBPrest,WEBP"})
	void the_format_is_read_from_the_picture_itself(String content, ImageFormat format) {
		var painting = painter(answering(content)).paint(DESCRIPTION);

		assertThat(painting.format()).isEqualTo(format);
		assertThat(painting.content()).isEqualTo(content.getBytes(StandardCharsets.ISO_8859_1));
	}

	@Test
	void anything_but_a_picture_is_a_failure_the_gm_can_understand() {
		assertThatThrownBy(() -> painter(answering("<svg onload='x'/>")).paint(DESCRIPTION))
				.isInstanceOf(PaintingFailedException.class).hasMessageContaining("returned no picture");
		assertThatThrownBy(() -> painter(_ -> new ImageResponse(List.of())).paint(DESCRIPTION))
				.isInstanceOf(PaintingFailedException.class).hasMessageContaining("returned no picture");
	}

	@ParameterizedTest
	@CsvSource({"KEY_REFUSED, true", "NOT_ALLOWED, true", "NO_BILLING, true", "DAY_USED_UP, true", "NO_CREDIT, true", "BUSY, true", "TURNED_DOWN, true", "UNREACHABLE, true", "UNKNOWN, false"})
	void only_unknown_trouble_costs_something(Trouble trouble, boolean free) {
		assertThat(failureWith(trouble).isFree()).isEqualTo(free);
	}

	@Test
	void a_refused_key_is_named() {
		assertThat(failureWith(Trouble.KEY_REFUSED)).hasMessage("OpenAI no longer accepts your key. Replace it in your profile.");
	}

	@Test
	void missing_credit_is_named() {
		assertThat(failureWith(Trouble.NO_CREDIT)).hasMessage("Your credit at OpenAI is used up. Add some there, or paint with another key.");
	}

	@ParameterizedTest
	@CsvSource(delimiter = '|', value = {
			"GEMINI | NOT_ALLOWED | Gemini knows your key, but doesn't let it paint yet. Check at Google AI Studio whether its project has to be verified or has a problem with billing.",
			"OPENAI | NOT_ALLOWED | OpenAI knows your key, but doesn't let it paint yet. Verify your organisation there, or allow the key to paint.",
			"GEMINI | NO_BILLING | Gemini asks for billing before it paints with your key. Turn it on at Google AI Studio, or upload a picture.",
			"GEMINI | DAY_USED_UP | Your key has reached its limit at Gemini for today. Go on tomorrow, or paint with another key."
	})
	void what_asking_again_would_not_change_says_what_would(AiProvider provider, Trouble trouble, String message) {
		assertThat(failureWith(provider, trouble)).hasMessage(message);
	}

	@ParameterizedTest
	@EnumSource
	void a_portrait_is_asked_for_once_and_taller_than_wide(AiProvider provider) throws Exception {
		try (var server = new Provider(200, painted(provider, JPEG))) {
			assertThat(paintWith(provider, server.port(), PLENTY).format()).isEqualTo(ImageFormat.JPEG);

			assertThat(server.requests).hasSize(1);
			var request = server.requests.getFirst();
			assertThat(request.toString()).contains(DESCRIPTION);
			switch (provider) {
				case GEMINI -> assertThat(request.at("/generationConfig/imageConfig/aspectRatio").asString()).isEqualTo("3:4");
				case OPENAI -> assertThat(request.path("size").asString()).isEqualTo("1024x1536");
			}
		}
	}

	@ParameterizedTest
	@EnumSource
	void a_provider_that_stalls_is_hung_up_on(AiProvider provider, CapturedOutput output) throws Exception {
		try (var server = new ServerSocket(0, 5, InetAddress.getLoopbackAddress())) {
			var hungUp = CompletableFuture.supplyAsync(() -> readUntilClosed(server));

			assertThatThrownBy(() -> paintWith(provider, server.getLocalPort(), Duration.ofSeconds(2)))
					.isInstanceOfSatisfying(PaintingFailedException.class, failure -> assertThat(failure.isFree()).isFalse())
					.hasMessage("The painter did not answer. Try again in a moment.");

			assertThat(hungUp.get(5, TimeUnit.SECONDS)).contains(DESCRIPTION);
		}
		assertThat(output).doesNotContain(DESCRIPTION);
	}

	@Test
	void a_cancelled_painting_ends_its_call_and_is_not_free() throws Exception {
		var started = new CountDownLatch(1);
		var hungUp = new CountDownLatch(1);
		var painter = painter(_ -> {
			started.countDown();
			try {
				new CountDownLatch(1).await();
			} catch (InterruptedException _) {
				hungUp.countDown();
			}
			throw new IllegalStateException("hung up");
		});
		var ending = new CompletableFuture<PaintingFailedException>();
		var work = Thread.ofVirtual().start(() -> ending.complete(failure(painter)));
		assertThat(started.await(5, TimeUnit.SECONDS)).isTrue();

		work.interrupt();

		assertThat(ending.get(5, TimeUnit.SECONDS).isFree()).isFalse();
		assertThat(hungUp.await(5, TimeUnit.SECONDS)).isTrue();
	}

	@ParameterizedTest
	@EnumSource
	void a_refusal_is_free_and_is_logged_without_its_text(AiProvider provider, CapturedOutput output) throws Exception {
		assertThat(failureWhenAnswering(provider, 400).isFree()).isTrue();

		assertThat(output).contains("TURNED_DOWN").doesNotContain(DESCRIPTION, "Exception:");
	}

	@ParameterizedTest
	@EnumSource
	void a_provider_that_breaks_may_have_done_the_work(AiProvider provider) throws Exception {
		assertThat(failureWhenAnswering(provider, 501).isFree()).isFalse();
	}

	@ParameterizedTest
	@EnumSource
	void a_provider_that_cannot_be_reached_is_free(AiProvider provider) {
		assertThatThrownBy(() -> paintWith(provider, PORT_NOBODY_LISTENS_ON, PLENTY))
				.isInstanceOfSatisfying(PaintingFailedException.class, failure -> assertThat(failure.isFree()).isTrue());
	}

	private PaintingFailedException failureWhenAnswering(AiProvider provider, int status) throws IOException {
		var refusal = "{\"error\":{\"code\":%d,\"status\":\"SOME_STATUS\",\"message\":\"No: %s\"}}".formatted(status, DESCRIPTION);
		try (var server = new Provider(status, refusal)) {
			var failure = catchThrowableOfType(PaintingFailedException.class, () -> paintWith(provider, server.port(), PLENTY));
			assertThat(server.requests).hasSize(1);
			return failure;
		}
	}

	private PaintingFailedException failureWith(Trouble trouble) {
		return failureWith(AiProvider.OPENAI, trouble);
	}

	private PaintingFailedException failureWith(AiProvider provider, Trouble trouble) {
		var refusal = new IllegalStateException("No: " + DESCRIPTION);
		when(client.provider()).thenReturn(provider);
		when(client.troubleIn(refusal)).thenReturn(trouble);
		return failure(painter(_ -> {
			throw refusal;
		}));
	}

	private static PaintingFailedException failure(PortraitPainter painter) {
		return catchThrowableOfType(PaintingFailedException.class, () -> painter.paint(DESCRIPTION));
	}

	private PortraitPainter.Painting paintWith(AiProvider provider, int port, Duration timeout) {
		var address = "http://127.0.0.1:" + port;
		var factory = switch (provider) {
			case GEMINI -> LocalGemini.at(address, "a-text-model", "an-image-model");
			case OPENAI -> LocalOpenAi.at(address, "a-text-model", "an-image-model");
		};
		when(access.open(any(), any(Job.class))).thenReturn(Optional.of(factory.open(ApiKey.typed("not-a-real-key-00004f2a"))));
		try (var painter = painters(timeout).of(GM, null).orElseThrow()) {
			return painter.paint(DESCRIPTION);
		}
	}

	private PortraitPainter painter(ImageModel model) {
		when(client.images()).thenReturn(model);
		when(access.open(GM, Job.PAINTING)).thenReturn(Optional.of(client));
		return painters(PLENTY).of(GM, null).orElseThrow();
	}

	private ClientPainters painters(Duration timeout) {
		return new ClientPainters(access, new IllustrationSettings(1, timeout));
	}

	private static String readUntilClosed(ServerSocket provider) {
		try (var connection = provider.accept()) {
			return new String(connection.getInputStream().readAllBytes(), StandardCharsets.UTF_8);
		} catch (IOException e) {
			throw new UncheckedIOException(e);
		}
	}

	private static ImageModel answering(String content) {
		return _ -> new ImageResponse(List.of(new ImageGeneration(new Image(null, base64(content)))));
	}

	private static String painted(AiProvider provider, String content) {
		return switch (provider) {
			case GEMINI -> "{\"candidates\":[{\"content\":{\"role\":\"model\",\"parts\":[{\"inlineData\":{\"mimeType\":\"image/jpeg\",\"data\":\"%s\"}}]}}]}"
					.formatted(base64(content));
			case OPENAI -> "{\"created\":1,\"data\":[{\"b64_json\":\"%s\"}]}".formatted(base64(content));
		};
	}

	private static String base64(String content) {
		return Base64.getEncoder().encodeToString(content.getBytes(StandardCharsets.ISO_8859_1));
	}

	private static final class Provider implements AutoCloseable {

		private final List<JsonNode> requests = new ArrayList<>();
		private final HttpServer server;

		Provider(int status, String answer) throws IOException {
			server = HttpServer.create(new InetSocketAddress(InetAddress.getLoopbackAddress(), 0), 0);
			server.createContext("/", exchange -> {
				requests.add(JsonMapper.shared().readTree(exchange.getRequestBody().readAllBytes()));
				var body = answer.getBytes(StandardCharsets.UTF_8);
				exchange.getResponseHeaders().add("Content-Type", "application/json");
				exchange.sendResponseHeaders(status, body.length);
				exchange.getResponseBody().write(body);
				exchange.close();
			});
			server.start();
		}

		int port() {
			return server.getAddress().getPort();
		}

		@Override
		public void close() {
			server.stop(0);
		}
	}
}
