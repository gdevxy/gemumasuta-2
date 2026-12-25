package ch.gdevxy.gemumasuta.assistant.adapter.out.gemini;

import java.util.Map;
import org.springframework.beans.factory.config.BeanFactoryPostProcessor;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.core.env.ConfigurableEnvironment;
import org.springframework.core.env.MapPropertySource;

/** Spring AI refuses to start the application when the key is blank or its variable is not set. Everything else works without it. */
@Configuration(proxyBeanMethods = false)
class MissingKey {

	static final String NOT_CONFIGURED = "not-configured";
	private static final String PROPERTY = "spring.ai.google.genai.api-key";

	@Bean
	static BeanFactoryPostProcessor startWithoutKey(ConfigurableEnvironment environment) {
		return beans -> replaceMissingKey(environment);
	}

	private static void replaceMissingKey(ConfigurableEnvironment environment) {
		String key = environment.resolvePlaceholders("${" + PROPERTY + ":}");
		boolean unresolved = key.startsWith("${");
		if (key.isBlank() || unresolved) {
			environment.getPropertySources().addFirst(new MapPropertySource("missing-gemini-key", Map.of(PROPERTY, NOT_CONFIGURED)));
		}
	}
}
