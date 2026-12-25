package ch.gdevxy.gemumasuta.assistant.adapter.out.gemini;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.springframework.ai.model.google.genai.autoconfigure.chat.GoogleGenAiChatAutoConfiguration;
import org.springframework.ai.model.tool.autoconfigure.ToolCallingAutoConfiguration;
import org.springframework.boot.autoconfigure.AutoConfigurations;
import org.springframework.boot.test.context.runner.ApplicationContextRunner;

class MissingKeyTest {

	@ParameterizedTest
	@CsvSource({"'', not-configured", "${NO_SUCH_VARIABLE}, not-configured", "a-key, a-key"})
	void the_application_starts_whatever_the_key(String key, String used) {
		new ApplicationContextRunner().withUserConfiguration(MissingKey.class)
				.withConfiguration(AutoConfigurations.of(ToolCallingAutoConfiguration.class, GoogleGenAiChatAutoConfiguration.class))
				.withPropertyValues("spring.ai.google.genai.api-key=" + key)
				.run(context -> {
					assertThat(context).hasNotFailed();
					assertThat(context.getEnvironment().getProperty("spring.ai.google.genai.api-key")).isEqualTo(used);
				});
	}
}
