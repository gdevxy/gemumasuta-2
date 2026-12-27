package ch.gdevxy.gemumasuta.provider.application;

import ch.gdevxy.gemumasuta.provider.AiClient;
import ch.gdevxy.gemumasuta.provider.AiProvider;
import ch.gdevxy.gemumasuta.provider.domain.ApiKey;

/** One for each provider. */
public interface ClientFactory {

	AiProvider provider();

	AiClient open(ApiKey key);

	/** Asks for something free, for at most ten seconds, and throws whatever goes wrong. A key that is known but may not be asked this passes. Only takes clients that it opened itself. */
	void check(AiClient client);
}
