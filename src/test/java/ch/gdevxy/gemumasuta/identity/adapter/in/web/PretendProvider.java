package ch.gdevxy.gemumasuta.identity.adapter.in.web;

import com.sun.net.httpserver.HttpExchange;
import com.sun.net.httpserver.HttpServer;
import java.io.IOException;
import java.net.InetAddress;
import java.net.InetSocketAddress;
import java.nio.charset.StandardCharsets;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import org.springframework.security.oauth2.client.registration.ClientRegistration;
import org.springframework.web.util.UriComponentsBuilder;

/** Plays a provider. Whoever brings a code back is who stands behind it here, as often as they like. */
final class PretendProvider implements AutoCloseable {

	private final HttpServer server;
	private final Map<String, String> people = new ConcurrentHashMap<>();
	private volatile Runnable beforeAnswering = () -> {
	};

	PretendProvider() throws IOException {
		server = HttpServer.create(new InetSocketAddress(InetAddress.getLoopbackAddress(), 0), 0);
		server.createContext("/token", this::token);
		server.createContext("/user", this::user);
		server.start();
	}

	/** @param user what the provider answers about them */
	void knows(String code, String user) {
		people.put(code, user);
	}

	void beforeAnswering(Runnable something) {
		beforeAnswering = something;
	}

	/** The same registration, with this server in place of the real one. */
	ClientRegistration insteadOf(ClientRegistration real) {
		var address = "http://localhost:" + server.getAddress().getPort();
		return ClientRegistration.withClientRegistration(real).tokenUri(address + "/token").userInfoUri(address + "/user").build();
	}

	private void token(HttpExchange exchange) throws IOException {
		var form = new String(exchange.getRequestBody().readAllBytes(), StandardCharsets.UTF_8);
		var code = UriComponentsBuilder.newInstance().query(form).build().getQueryParams().getFirst("code");
		if (code != null && people.containsKey(code)) {
			answer(exchange, 200, "{\"access_token\": \"%s\", \"token_type\": \"Bearer\", \"expires_in\": 60}".formatted(code));
		} else {
			answer(exchange, 400, "{\"error\": \"invalid_grant\"}");
		}
	}

	private void user(HttpExchange exchange) throws IOException {
		beforeAnswering.run();
		var token = exchange.getRequestHeaders().getFirst("Authorization").substring("Bearer ".length());
		answer(exchange, 200, people.get(token));
	}

	private static void answer(HttpExchange exchange, int status, String json) throws IOException {
		var body = json.getBytes(StandardCharsets.UTF_8);
		exchange.getResponseHeaders().add("Content-Type", "application/json");
		exchange.sendResponseHeaders(status, body.length);
		exchange.getResponseBody().write(body);
		exchange.close();
	}

	@Override
	public void close() {
		server.stop(0);
	}
}
