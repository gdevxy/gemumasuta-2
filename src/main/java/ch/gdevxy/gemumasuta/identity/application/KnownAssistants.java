package ch.gdevxy.gemumasuta.identity.application;

import ch.gdevxy.gemumasuta.identity.domain.AssistantDocuments;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import org.jspecify.annotations.Nullable;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.security.oauth2.server.authorization.client.RegisteredClient;
import org.springframework.security.oauth2.server.authorization.client.RegisteredClientRepository;
import org.springframework.stereotype.Component;

/** The assistants that may ask for access. Each is known by the address of the document it publishes about itself. */
@Component
public class KnownAssistants implements RegisteredClientRepository {

	private static final Duration FRESH = Duration.ofHours(1);
	private static final Duration PAUSE_AFTER_FAILURE = Duration.ofMinutes(1);

	private final KnownAssistantsSettings settings;
	private final AssistantDocuments documents;
	private final AssistantRegistrations registrations;
	private final Clock clock;
	private final Map<String, Instant> nextReading = new ConcurrentHashMap<>();

	@Autowired
	KnownAssistants(KnownAssistantsSettings settings, AssistantDocuments documents, AssistantRegistrations registrations) {
		this(settings, documents, registrations, Clock.systemUTC());
	}

	KnownAssistants(KnownAssistantsSettings settings, AssistantDocuments documents, AssistantRegistrations registrations, Clock clock) {
		this.settings = settings;
		this.documents = documents;
		this.registrations = registrations;
		this.clock = clock;
	}

	public boolean isKnown(@Nullable String clientId) {
		return clientId != null && settings.documents().contains(clientId);
	}

	/** Reads the assistant's document first when the stored copy is old. */
	@Override
	public @Nullable RegisteredClient findByClientId(String clientId) {
		if (!isKnown(clientId)) {
			return null;
		}
		readAgainWhenOld(clientId);
		return stored(clientId);
	}

	/** Connections go on while the assistant's document cannot be reached. */
	public @Nullable RegisteredClient stored(String clientId) {
		return isKnown(clientId) ? registrations.publishedAt(clientId).orElse(null) : null;
	}

	@Override
	public @Nullable RegisteredClient findById(String id) {
		return registrations.withId(id).orElse(null);
	}

	@Override
	public void save(RegisteredClient assistant) {
		throw new UnsupportedOperationException("Assistants are known by their documents");
	}

	private void readAgainWhenOld(String address) {
		var now = clock.instant();
		if (now.isBefore(nextReading.getOrDefault(address, Instant.MIN))) {
			return;
		}
		var document = documents.read(address);
		document.ifPresent(registrations::keep);
		nextReading.put(address, now.plus(document.isPresent() ? FRESH : PAUSE_AFTER_FAILURE));
	}
}
