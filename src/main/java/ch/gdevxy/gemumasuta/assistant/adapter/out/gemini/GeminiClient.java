package ch.gdevxy.gemumasuta.assistant.adapter.out.gemini;

import com.google.genai.Client;
import com.google.genai.types.HttpOptions;
import com.google.genai.types.HttpRetryOptions;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

/** Replaces Spring AI's own client, which quietly repeats refused calls. Repeats are decided, and counted, by the application. */
@Configuration(proxyBeanMethods = false)
class GeminiClient {

	@Bean
	Client googleGenAiClient(@Value("${spring.ai.google.genai.api-key}") String key) {
		return Client.builder().apiKey(key).httpOptions(once().build()).build();
	}

	static HttpOptions.Builder once() {
		return HttpOptions.builder().apiVersion("v1beta").retryOptions(HttpRetryOptions.builder().attempts(1).build());
	}
}
