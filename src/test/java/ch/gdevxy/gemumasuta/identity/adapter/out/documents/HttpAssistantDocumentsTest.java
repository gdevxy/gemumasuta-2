package ch.gdevxy.gemumasuta.identity.adapter.out.documents;

import static org.assertj.core.api.Assertions.assertThat;

import ch.gdevxy.gemumasuta.identity.domain.AssistantDocument;
import com.sun.net.httpserver.HttpExchange;
import com.sun.net.httpserver.HttpServer;
import java.io.IOException;
import java.net.InetAddress;
import java.net.InetSocketAddress;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.util.List;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.atomic.AtomicInteger;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import tools.jackson.databind.json.JsonMapper;

class HttpAssistantDocumentsTest {

	private static final String REDIRECT = "http://localhost/callback";

	private final HttpAssistantDocuments documents = new HttpAssistantDocuments(JsonMapper.shared(), Duration.ofSeconds(5));
	private HttpServer server;
	private String address;

	@BeforeEach
	void publish() throws IOException {
		server = HttpServer.create(new InetSocketAddress(InetAddress.getLoopbackAddress(), 0), 0);
		server.start();
		address = "http://localhost:" + server.getAddress().getPort() + "/client.json";
	}

	@AfterEach
	void stop() {
		server.stop(0);
	}

	@ParameterizedTest
	@ValueSource(strings = {
			"", ", \"token_endpoint_auth_method\": \"none\"", ", \"something\": {\"new\": true}",
			", \"token_endpoint_auth_method\": \"private_key_jwt\", \"token_endpoint_auth_methods_supported\": [\"none\", \"private_key_jwt\"]"})
	void a_document_of_an_assistant_without_a_secret_is_read(String more) {
		answer(200, document(address, more));

		assertThat(documents.read(address)).contains(new AssistantDocument(address, "Claude", List.of(REDIRECT)));
	}

	@ParameterizedTest
	@ValueSource(strings = {
			", \"token_endpoint_auth_method\": \"client_secret_basic\"", ", \"token_endpoint_auth_method\": \"private_key_jwt\"",
			", \"token_endpoint_auth_methods_supported\": [\"private_key_jwt\"]"})
	void an_assistant_that_insists_on_a_secret_is_refused(String more) {
		answer(200, document(address, more));

		assertThat(documents.read(address)).isEmpty();
	}

	@Test
	void a_document_about_another_address_is_refused() {
		answer(200, document("https://claude.ai/client.json", ""));

		assertThat(documents.read(address)).isEmpty();
	}

	@ParameterizedTest
	@ValueSource(strings = {"", "null", "[]", "<html>", "{}", "{\"client_id\": 1}"})
	void what_is_no_document_is_refused(String body) {
		answer(200, body);

		assertThat(documents.read(address)).isEmpty();
	}

	@ParameterizedTest
	@ValueSource(ints = {201, 404, 500})
	void only_a_plain_success_counts(int status) {
		answer(status, document(address, ""));

		assertThat(documents.read(address)).isEmpty();
	}

	@Test
	void a_redirect_is_not_followed() {
		var visits = new AtomicInteger();
		server.createContext("/elsewhere", exchange -> {
			visits.incrementAndGet();
			send(exchange, 200, document(address, ""));
		});
		server.createContext("/client.json", exchange -> {
			exchange.getResponseHeaders().add("Location", "/elsewhere");
			send(exchange, 302, "");
		});

		assertThat(documents.read(address)).isEmpty();
		assertThat(visits).hasValue(0);
	}

	@Test
	void a_document_that_is_too_large_is_refused() {
		answer(200, document(address, ", \"padding\": \"" + "x".repeat(5 * 1024) + "\""));

		assertThat(documents.read(address)).isEmpty();
	}

	@Test
	void nobody_waits_for_a_document_that_never_ends() {
		var end = new CountDownLatch(1);
		server.createContext("/client.json", exchange -> {
			exchange.sendResponseHeaders(200, 0);
			exchange.getResponseBody().write('{');
			exchange.getResponseBody().flush();
			try {
				end.await();
			} catch (InterruptedException _) {
				Thread.currentThread().interrupt();
			}
			exchange.close();
		});

		try {
			assertThat(new HttpAssistantDocuments(JsonMapper.shared(), Duration.ofMillis(200)).read(address)).isEmpty();
		} finally {
			end.countDown();
		}
	}

	@Test
	void an_assistant_that_cannot_be_reached_has_no_document() {
		server.stop(0);

		assertThat(documents.read(address)).isEmpty();
	}

	private void answer(int status, String body) {
		server.createContext("/client.json", exchange -> send(exchange, status, body));
	}

	private static void send(HttpExchange exchange, int status, String body) throws IOException {
		var bytes = body.getBytes(StandardCharsets.UTF_8);
		exchange.sendResponseHeaders(status, bytes.length == 0 ? -1 : bytes.length);
		exchange.getResponseBody().write(bytes);
		exchange.close();
	}

	private static String document(String clientId, String more) {
		return "{\"client_id\": \"%s\", \"client_name\": \"Claude\", \"redirect_uris\": [\"%s\"]%s}".formatted(clientId, REDIRECT, more);
	}
}
