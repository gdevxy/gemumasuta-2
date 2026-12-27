package ch.gdevxy.gemumasuta.provider.adapter.out.gemini;

import ch.gdevxy.gemumasuta.provider.AiClient;
import ch.gdevxy.gemumasuta.provider.AiProvider;
import ch.gdevxy.gemumasuta.provider.application.ClientFactory;
import ch.gdevxy.gemumasuta.provider.domain.ApiKey;
import com.google.genai.Client;
import com.google.genai.types.HttpOptions;
import com.google.genai.types.HttpRetryOptions;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;

@Component
@RequiredArgsConstructor
class GeminiClients implements ClientFactory {

	private final GeminiSettings settings;

	@Override
	public AiProvider provider() {
		return AiProvider.GEMINI;
	}

	@Override
	public AiClient open(ApiKey key) {
		var once = HttpOptions.builder()
				.baseUrl(settings.baseUrl().toString())
				.apiVersion("v1beta")
				.retryOptions(HttpRetryOptions.builder().attempts(1).build())
				.build();
		return new GeminiClient(Client.builder().apiKey(key.value()).vertexAI(false).httpOptions(once).build(), settings);
	}

	@Override
	public void check(AiClient client) {
		((GeminiClient) client).listModels();
	}
}
