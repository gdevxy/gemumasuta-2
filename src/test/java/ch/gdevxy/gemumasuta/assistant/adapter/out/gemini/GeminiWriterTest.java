package ch.gdevxy.gemumasuta.assistant.adapter.out.gemini;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.assertj.core.api.Assertions.catchThrowableOfType;

import ch.gdevxy.gemumasuta.assistant.application.AssistantSettings;
import ch.gdevxy.gemumasuta.assistant.domain.Assignment;
import ch.gdevxy.gemumasuta.assistant.domain.Effort;
import ch.gdevxy.gemumasuta.assistant.domain.WriterUnavailableException;
import ch.gdevxy.gemumasuta.assistant.domain.answer.Answers;
import com.google.genai.Client;
import com.sun.net.httpserver.HttpServer;
import java.io.IOException;
import java.net.InetSocketAddress;
import java.time.Duration;
import java.util.List;
import java.util.Map;
import java.util.concurrent.BlockingQueue;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.LinkedBlockingQueue;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.junit.jupiter.params.provider.ValueSource;
import org.springframework.ai.google.genai.GoogleGenAiChatModel;
import org.springframework.ai.google.genai.GoogleGenAiChatOptions;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

class GeminiWriterTest {

	private static final JsonMapper JSON = JsonMapper.shared();
	private static final Assignment<Answers.Line> REPLY = new Assignment<>(Answers.Line.class, Effort.QUICK, 4_000, "Be brief", "They say {hello}");

	private final BlockingQueue<JsonNode> requests = new LinkedBlockingQueue<>();
	private final CountDownLatch end = new CountDownLatch(1);
	private HttpServer google;

	@BeforeEach
	void start() throws IOException {
		google = HttpServer.create(new InetSocketAddress("localhost", 0), 0);
		google.start();
	}

	@AfterEach
	void stop() {
		end.countDown();
		google.stop(0);
	}

	@Test
	void an_answer_is_typed_and_asked_for_with_its_schema_and_little_thinking() {
		answers(200, "{\"topic\":\"Rain\",\"say\":\"Still raining.\",\"how\":\"\"}");

		assertThat(writer("key", Duration.ofSeconds(20)).write(REPLY)).isEqualTo(new Answers.Line("Rain", "Still raining.", ""));

		JsonNode request = requests.remove();
		assertThat(request.at("/systemInstruction/parts/0/text").asString()).isEqualTo("Be brief");
		assertThat(request.at("/contents/0/parts/0/text").asString()).isEqualTo("They say {hello}");
		assertThat(request.at("/generationConfig/thinkingConfig/thinkingLevel").asString()).isEqualTo("LOW");
		assertThat(request.at("/generationConfig/maxOutputTokens").asInt()).isEqualTo(4_000);
		assertThat(request.at("/generationConfig/responseMimeType").asString()).isEqualTo("application/json");
		assertThat(request.path("generationConfig").toString()).contains("\"topic\"", "\"say\"");
	}

	@ParameterizedTest
	@ValueSource(strings = {"{\"topic\":", "{\"topic\":\"Rain\"}", "{\"topic\":\"Rain\",\"say\":null,\"how\":\"\"}", ""})
	void an_answer_of_the_wrong_shape_is_unusable_after_a_single_call(String answer) {
		answers(200, answer);

		assertThat(failure(writer("key", Duration.ofSeconds(20)))).returns(true, WriterUnavailableException::charged).returns(true, WriterUnavailableException::worthRepeating);
		assertThat(requests).hasSize(1);
	}

	@ParameterizedTest
	@CsvSource({"400, false", "403, false", "429, true", "500, true", "503, true"})
	void a_refusal_by_the_provider_is_free_and_not_repeated_here(int status, boolean worthRepeating) {
		answers(status, "");

		assertThat(failure(writer("key", Duration.ofSeconds(20)))).hasMessageContaining("Please try again")
				.returns(false, WriterUnavailableException::charged).returns(worthRepeating, WriterUnavailableException::worthRepeating);
		assertThat(requests).hasSize(1);
	}

	@Test
	void a_provider_that_cannot_be_reached_is_free() {
		GeminiWriter writer = writer("key", Duration.ofSeconds(20));
		google.stop(0);

		assertThat(failure(writer).charged()).isFalse();
	}

	@Test
	void waiting_ends_at_the_timeout() {
		google.createContext("/", exchange -> {
			try {
				end.await();
			} catch (InterruptedException e) {
				Thread.currentThread().interrupt();
			}
			exchange.close();
		});

		assertThat(failure(writer("key", Duration.ofMillis(200)))).hasMessageContaining("too long").returns(true, WriterUnavailableException::charged);
	}

	@Test
	void without_a_key_nothing_is_asked() {
		for (String key : List.of("", " ", "not-configured")) {
			GeminiWriter writer = writer(key, Duration.ofSeconds(20));
			assertThat(writer.available()).isFalse();
			assertThatThrownBy(() -> writer.write(REPLY)).hasMessageContaining("not set up");
		}
		assertThat(requests).isEmpty();
	}

	private static WriterUnavailableException failure(GeminiWriter writer) {
		return catchThrowableOfType(WriterUnavailableException.class, () -> writer.write(REPLY));
	}

	private void answers(int status, String text) {
		google.createContext("/", exchange -> {
			requests.add(JSON.readTree(exchange.getRequestBody().readAllBytes()));
			byte[] body = JSON.writeValueAsBytes(status == 200 ? answer(text) : Map.of("error", Map.of("code", status, "message", "API key not valid", "status", "INVALID_ARGUMENT")));
			exchange.getResponseHeaders().add("Content-Type", "application/json");
			exchange.sendResponseHeaders(status, body.length);
			exchange.getResponseBody().write(body);
			exchange.close();
		});
	}

	private static Map<String, Object> answer(String text) {
		return Map.of("candidates", List.of(Map.of("content", Map.of("role", "model", "parts", List.of(Map.of("text", text))), "finishReason", "STOP", "index", 0)),
				"usageMetadata", Map.of("promptTokenCount", 1, "candidatesTokenCount", 1, "totalTokenCount", 2));
	}

	private GeminiWriter writer(String key, Duration timeout) {
		Client client = Client.builder().apiKey("test").httpOptions(GeminiClient.once()
				.baseUrl("http://localhost:" + google.getAddress().getPort()).build()).build();
		GoogleGenAiChatModel model = GoogleGenAiChatModel.builder().genAiClient(client)
				.options(GoogleGenAiChatOptions.builder().model("gemini-3-flash-preview").build()).build();
		return new GeminiWriter(model, new AssistantSettings(1, 1, timeout, timeout, 1), key);
	}
}
