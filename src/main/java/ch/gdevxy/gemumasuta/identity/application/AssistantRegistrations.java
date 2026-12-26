package ch.gdevxy.gemumasuta.identity.application;

import ch.gdevxy.gemumasuta.identity.domain.AssistantDocument;
import java.util.Optional;
import org.springframework.security.oauth2.server.authorization.client.RegisteredClient;

/** The last good copy of each assistant's document. */
public interface AssistantRegistrations {

	void keep(AssistantDocument document);

	Optional<RegisteredClient> withId(String id);

	Optional<RegisteredClient> publishedAt(String address);
}
