package ch.gdevxy.gemumasuta.play;

import static org.assertj.core.api.Assertions.assertThat;

import java.io.BufferedReader;
import java.io.IOException;
import java.io.InputStream;
import java.io.InputStreamReader;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.net.http.HttpResponse.BodyHandlers;
import java.util.concurrent.BlockingQueue;
import java.util.concurrent.LinkedBlockingQueue;
import java.util.concurrent.TimeUnit;

/** Listens to a table the way a browser does. */
final class TableStream implements AutoCloseable {

	record Event(String name, String data) {
	}

	private static final Event END = new Event("end of stream", "");

	private final HttpClient client = HttpClient.newHttpClient();
	private final BlockingQueue<Event> events = new LinkedBlockingQueue<>();
	private final HttpResponse<InputStream> response;

	TableStream(int port, String code) throws Exception {
		var request = HttpRequest.newBuilder(URI.create("http://localhost:%d/api/table/%s/stream".formatted(port, code)))
				.header("Accept", "text/event-stream").build();
		response = client.send(request, BodyHandlers.ofInputStream());
		Thread.ofVirtual().start(this::listen);
	}

	int status() {
		return response.statusCode();
	}

	String contentType() {
		return response.headers().firstValue("Content-Type").orElse("");
	}

	Event next() throws InterruptedException {
		var event = events.poll(10, TimeUnit.SECONDS);
		assertThat(event).as("an event within ten seconds").isNotNull();
		return event;
	}

	String nextTable() throws InterruptedException {
		var event = next();
		assertThat(event.name()).isEqualTo("table");
		return event.data();
	}

	void expectEnd() throws InterruptedException {
		assertThat(next()).isEqualTo(END);
	}

	@Override
	public void close() {
		client.shutdownNow();
	}

	private void listen() {
		try (var reader = new BufferedReader(new InputStreamReader(response.body()))) {
			var name = "";
			for (var line = reader.readLine(); line != null; line = reader.readLine()) {
				if (line.startsWith("event:")) {
					name = line.substring(6);
				} else if (line.startsWith("data:")) {
					events.add(new Event(name, line.substring(5)));
				}
			}
			events.add(END);
		} catch (IOException closed) {
			events.add(END);
		}
	}
}
