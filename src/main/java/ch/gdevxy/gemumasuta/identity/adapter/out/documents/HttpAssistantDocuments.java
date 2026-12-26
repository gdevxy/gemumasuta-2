package ch.gdevxy.gemumasuta.identity.adapter.out.documents;

import ch.gdevxy.gemumasuta.identity.domain.AssistantDocument;
import ch.gdevxy.gemumasuta.identity.domain.AssistantDocuments;
import com.fasterxml.jackson.annotation.JsonProperty;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpClient.Redirect;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse.BodyHandlers;
import java.time.Duration;
import java.util.List;
import java.util.Optional;
import java.util.concurrent.ExecutionException;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.TimeoutException;
import lombok.extern.slf4j.Slf4j;
import org.jspecify.annotations.Nullable;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Component;
import tools.jackson.core.JacksonException;
import tools.jackson.databind.json.JsonMapper;

/** Reads OAuth Client ID Metadata Documents. */
@Component
@Slf4j
class HttpAssistantDocuments implements AssistantDocuments {

	private static final int LARGEST = 5 * 1024;
	private static final String NO_SECRET = "none";

	private final HttpClient http = HttpClient.newBuilder().followRedirects(Redirect.NEVER).build();
	private final JsonMapper json;
	private final Duration patience;

	@Autowired
	HttpAssistantDocuments(JsonMapper json) {
		this(json, Duration.ofSeconds(5));
	}

	HttpAssistantDocuments(JsonMapper json, Duration patience) {
		this.json = json;
		this.patience = patience;
	}

	@Override
	public Optional<AssistantDocument> read(String address) {
		var request = HttpRequest.newBuilder(URI.create(address)).header("Accept", "application/json").build();
		var reading = http.sendAsync(request, BodyHandlers.limiting(BodyHandlers.ofByteArray(), LARGEST));
		try {
			var answer = reading.get(patience.toMillis(), TimeUnit.MILLISECONDS);
			if (answer.statusCode() != 200) {
				throw new IllegalArgumentException("It was answered with " + answer.statusCode());
			}
			return Optional.of(document(address, json.readValue(answer.body(), Published.class)));
		} catch (ExecutionException | TimeoutException | JacksonException | IllegalArgumentException e) {
			log.warn("The document of the assistant {} cannot be used: {}", address, e.toString());
			return Optional.empty();
		} catch (InterruptedException _) {
			Thread.currentThread().interrupt();
			return Optional.empty();
		} finally {
			reading.cancel(true);
		}
	}

	private static AssistantDocument document(String address, @Nullable Published published) {
		if (published == null || !address.equals(published.clientId())) {
			throw new IllegalArgumentException("It describes another assistant");
		}
		if (!published.worksWithoutSecret()) {
			throw new IllegalArgumentException("It asks for a way to identify itself that is not supported");
		}
		return new AssistantDocument(address, published.name(), published.redirectUris());
	}

	/** An assistant that offers several ways to identify itself lists them, and names the one it likes best separately. */
	private record Published(
			@JsonProperty("client_id") @Nullable String clientId,
			@JsonProperty("client_name") @Nullable String name,
			@JsonProperty("redirect_uris") @Nullable List<String> redirectUris,
			@JsonProperty("token_endpoint_auth_method") @Nullable String preferredMethod,
			@JsonProperty("token_endpoint_auth_methods_supported") @Nullable List<String> methods) {

		boolean worksWithoutSecret() {
			return methods == null ? preferredMethod == null || NO_SECRET.equals(preferredMethod) : methods.contains(NO_SECRET);
		}
	}
}
