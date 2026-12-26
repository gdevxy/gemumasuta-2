package ch.gdevxy.gemumasuta.identity.domain;

import java.util.Optional;

public interface AssistantDocuments {

	/** @return nothing when the document cannot be read or used right now */
	Optional<AssistantDocument> read(String address);
}
