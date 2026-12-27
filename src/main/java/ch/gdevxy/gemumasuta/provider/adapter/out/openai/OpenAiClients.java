package ch.gdevxy.gemumasuta.provider.adapter.out.openai;

import ch.gdevxy.gemumasuta.provider.AiClient;
import ch.gdevxy.gemumasuta.provider.AiProvider;
import ch.gdevxy.gemumasuta.provider.application.ClientFactory;
import ch.gdevxy.gemumasuta.provider.domain.ApiKey;
import com.openai.client.OpenAIClientImpl;
import com.openai.core.ClientOptions;
import com.openai.core.LogLevel;
import lombok.RequiredArgsConstructor;
import org.springframework.ai.openai.http.okhttp.SpringAiOpenAiHttpClient;
import org.springframework.stereotype.Component;

@Component
@RequiredArgsConstructor
class OpenAiClients implements ClientFactory {

	private final OpenAiSettings settings;

	@Override
	public AiProvider provider() {
		return AiProvider.OPENAI;
	}

	@Override
	public AiClient open(ApiKey key) {
		var once = ClientOptions.builder()
				.httpClient(SpringAiOpenAiHttpClient.builder().build())
				.baseUrl(settings.baseUrl().toString())
				.apiKey(key.value())
				.maxRetries(0)
				.logLevel(LogLevel.OFF)
				.build();
		return new OpenAiClient(new OpenAIClientImpl(once), settings);
	}

	@Override
	public void check(AiClient client) {
		((OpenAiClient) client).tryKey();
	}
}
