package ch.gdevxy.gemumasuta.provider.adapter.out;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.catchThrowable;

import ch.gdevxy.gemumasuta.provider.AiClient;
import ch.gdevxy.gemumasuta.provider.AiClient.Thinking;
import ch.gdevxy.gemumasuta.provider.Trouble;
import ch.gdevxy.gemumasuta.provider.application.ClientFactory;
import ch.gdevxy.gemumasuta.provider.domain.ApiKey;
import com.sun.net.httpserver.Headers;
import com.sun.net.httpserver.HttpContext;
import com.sun.net.httpserver.HttpServer;
import java.io.IOException;
import java.net.InetAddress;
import java.net.InetSocketAddress;
import java.nio.charset.StandardCharsets;
import java.util.List;
import java.util.concurrent.BlockingQueue;
import java.util.concurrent.LinkedBlockingQueue;
import java.util.function.Consumer;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.ai.chat.client.ChatClient;
import org.springframework.ai.image.ImagePrompt;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

/** What every provider has to do, asked over real HTTP. */
public abstract class ClientContract {

	protected static final String KEY = "not-a-real-key-00004f2a";
	protected static final String TEXT_MODEL = "a-text-model";
	protected static final String IMAGE_MODEL = "an-image-model";
	protected static final int LONGEST_ANSWER = 4_000;

	private static final JsonMapper JSON = JsonMapper.shared();
	private static final String PICTURE = "cGljdHVyZQ==";
	private static final List<Consumer<AiClient>> ALL_WORK = List.of(ClientContract::write, ClientContract::paint);

	private final BlockingQueue<Request> requests = new LinkedBlockingQueue<>();
	private HttpServer provider;
	private HttpContext answering;

	public record Request(String path, Headers headers, JsonNode body) {
	}

	public record Answer(int status, String body) {
	}

	record Line(String topic, String say) {
	}

	protected abstract ClientFactory factoryFor(String address);

	protected abstract String written(String text);

	protected abstract String painted(String base64);

	protected abstract void assertWritingRequest(Request request);

	protected abstract void assertPaintingRequest(Request request);

	protected abstract void assertTrialRequest(Request request);

	protected abstract List<Answer> refusedKey();

	protected abstract List<Answer> notAllowed();

	protected abstract List<Answer> missingCredit();

	protected abstract List<Answer> usedUpForToday();

	protected abstract List<Answer> busy();

	protected abstract List<Answer> turnedDown();

	@BeforeEach
	void start() throws IOException {
		provider = HttpServer.create(new InetSocketAddress(InetAddress.getLoopbackAddress(), 0), 0);
		provider.start();
	}

	@AfterEach
	void stop() {
		provider.stop(0);
	}

	@Test
	void an_answer_is_asked_for_once_with_the_key_and_the_schema() {
		answers(new Answer(200, written("{\"topic\":\"Rain\",\"say\":\"Still raining.\"}")));

		try (var client = open()) {
			assertThat(write(client)).isEqualTo(new Line("Rain", "Still raining."));
		}

		assertThat(requests).hasSize(1);
		assertWritingRequest(requests.remove());
	}

	@Test
	void a_picture_comes_back_as_base64() {
		answers(new Answer(200, painted(PICTURE)));

		try (var client = open()) {
			assertThat(paint(client)).isEqualTo(PICTURE);
		}

		assertThat(requests).hasSize(1);
		assertPaintingRequest(requests.remove());
	}

	@Test
	void a_key_is_tried_without_paying_and_without_waiting_long() {
		answers(new Answer(200, "{\"data\":[],\"models\":[]}"));

		try (var client = open()) {
			factory().check(client);
		}

		assertThat(requests).hasSize(1);
		assertTrialRequest(requests.remove());
	}

	@Test
	void a_refused_key_is_recognised() {
		assertTrouble(refusedKey(), Trouble.KEY_REFUSED);
	}

	@Test
	void a_refused_key_is_recognised_when_it_is_tried() {
		for (var answer : refusedKey()) {
			answers(answer);
			assertThat(troubleWith(factory()::check)).as(answer.toString()).isEqualTo(Trouble.KEY_REFUSED);
		}
	}

	@Test
	void a_good_key_that_may_not_do_this_yet_is_not_called_refused() {
		assertTrouble(notAllowed(), Trouble.NOT_ALLOWED);
	}

	@Test
	void a_limit_for_the_day_is_told_from_a_busy_moment() {
		assertTrouble(usedUpForToday(), Trouble.DAY_USED_UP);
	}

	@Test
	void missing_credit_is_recognised() {
		assertTrouble(missingCredit(), Trouble.NO_CREDIT);
	}

	@Test
	void a_busy_provider_is_recognised() {
		assertTrouble(busy(), Trouble.BUSY);
	}

	@Test
	void a_description_that_is_turned_down_is_not_blamed_on_the_key() {
		assertTrouble(turnedDown(), Trouble.TURNED_DOWN);
	}

	@Test
	void a_provider_that_cannot_be_reached_is_recognised() {
		provider.stop(0);

		for (var work : ALL_WORK) {
			assertThat(troubleWith(work)).isEqualTo(Trouble.UNREACHABLE);
		}
		assertThat(troubleWith(factory()::check)).isEqualTo(Trouble.UNREACHABLE);
	}

	@Test
	void nothing_is_repeated() {
		assertTrouble(List.of(new Answer(500, "{}")), Trouble.UNKNOWN);
	}

	@Test
	void an_answer_of_the_wrong_shape_may_have_cost_something() {
		answers(new Answer(200, "{"));

		for (var work : ALL_WORK) {
			assertThat(troubleWith(work)).isEqualTo(Trouble.UNKNOWN);
		}
	}

	@Test
	void a_client_never_shows_its_key() {
		try (var client = open()) {
			assertThat(client.toString()).doesNotContain(KEY);
			assertThat(client.writing(Thinking.LOW, LONGEST_ANSWER).build().toString()).doesNotContain(KEY);
		}
	}

	protected final void tryOut(Answer answer) {
		answers(answer);
		try (var client = open()) {
			factory().check(client);
		}
	}

	protected final void assertTrouble(List<Answer> answers, Trouble trouble) {
		for (var answer : answers) {
			answers(answer);
			for (var work : ALL_WORK) {
				assertThat(troubleWith(work)).as(answer.toString()).isEqualTo(trouble);
				assertThat(requests).as("requests").hasSize(1);
				requests.clear();
			}
		}
	}

	private Trouble troubleWith(Consumer<AiClient> work) {
		try (var client = open()) {
			var failure = catchThrowable(() -> work.accept(client));
			assertThat(failure).isNotNull();
			return client.troubleIn(failure);
		}
	}

	private static Line write(AiClient client) {
		return ChatClient.create(client.chat()).prompt()
				.system("Be brief").user("Say something")
				.options(client.writing(Thinking.HIGH, LONGEST_ANSWER))
				.call().entity(Line.class, answer -> answer.useProviderStructuredOutput());
	}

	private static String paint(AiClient client) {
		return client.images().call(new ImagePrompt("A tired foreman")).getResult().getOutput().getB64Json();
	}

	private ClientFactory factory() {
		return factoryFor("http://127.0.0.1:" + provider.getAddress().getPort());
	}

	private AiClient open() {
		return factory().open(ApiKey.typed(KEY));
	}

	private void answers(Answer answer) {
		if (answering != null) {
			provider.removeContext(answering);
		}
		answering = provider.createContext("/", exchange -> {
			var sent = exchange.getRequestBody().readAllBytes();
			requests.add(new Request(exchange.getRequestURI().getPath(), exchange.getRequestHeaders(), sent.length == 0 ? null : JSON.readTree(sent)));
			var body = answer.body().getBytes(StandardCharsets.UTF_8);
			exchange.getResponseHeaders().add("Content-Type", "application/json");
			exchange.sendResponseHeaders(answer.status(), body.length);
			exchange.getResponseBody().write(body);
			exchange.close();
		});
	}
}
