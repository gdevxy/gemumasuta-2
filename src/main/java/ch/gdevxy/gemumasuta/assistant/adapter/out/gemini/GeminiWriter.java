package ch.gdevxy.gemumasuta.assistant.adapter.out.gemini;

import ch.gdevxy.gemumasuta.assistant.application.AssistantSettings;
import ch.gdevxy.gemumasuta.assistant.domain.Assignment;
import ch.gdevxy.gemumasuta.assistant.domain.Effort;
import ch.gdevxy.gemumasuta.assistant.domain.Writer;
import ch.gdevxy.gemumasuta.assistant.domain.WriterUnavailableException;
import com.google.genai.errors.ApiException;
import java.time.Duration;
import java.util.List;
import java.util.concurrent.ExecutionException;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.TimeoutException;
import lombok.extern.slf4j.Slf4j;
import org.springframework.ai.chat.client.ChatClient;
import org.springframework.ai.chat.messages.SystemMessage;
import org.springframework.ai.chat.messages.UserMessage;
import org.springframework.ai.chat.model.ChatModel;
import org.springframework.ai.google.genai.GoogleGenAiChatOptions;
import org.springframework.ai.google.genai.common.GoogleGenAiThinkingLevel;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.NestedExceptionUtils;
import org.springframework.stereotype.Component;

@Slf4j
@Component
class GeminiWriter implements Writer {

	private static final String NO_KEY = "not-configured";

	private final ChatClient gemini;
	private final AssistantSettings settings;
	private final boolean available;
	private final ExecutorService threads = Executors.newVirtualThreadPerTaskExecutor();

	GeminiWriter(ChatModel gemini, AssistantSettings settings, @Value("${spring.ai.google.genai.api-key:}") String key) {
		this.gemini = ChatClient.create(gemini);
		this.settings = settings;
		this.available = !key.isBlank() && !key.equals(NO_KEY);
	}

	@Override
	public boolean available() {
		return available;
	}

	@Override
	public <T> T write(Assignment<T> assignment) {
		if (!available) {
			throw WriterUnavailableException.notConfigured();
		}
		Future<T> answer = threads.submit(() -> ask(assignment));
		try {
			return answer.get(timeout(assignment.effort()).toMillis(), TimeUnit.MILLISECONDS);
		} catch (TimeoutException e) {
			log.warn("No {} within {}", assignment.answer().getSimpleName(), timeout(assignment.effort()));
			throw WriterUnavailableException.tooSlow(e);
		} catch (ExecutionException e) {
			log.warn("No {}: {}", assignment.answer().getSimpleName(), reason(e));
			throw WriterUnavailableException.failed(e.getCause());
		} catch (InterruptedException e) {
			Thread.currentThread().interrupt();
			throw WriterUnavailableException.failed(e);
		} finally {
			answer.cancel(true);
		}
	}

	private <T> T ask(Assignment<T> assignment) {
		return gemini.prompt()
				.messages(List.of(new SystemMessage(assignment.instructions()), new UserMessage(assignment.material())))
				.options(GoogleGenAiChatOptions.builder().thinkingLevel(thinking(assignment.effort())))
				.call()
				.entity(assignment.answer(), answer -> answer.useProviderStructuredOutput().validateSchema());
	}

	private static GoogleGenAiThinkingLevel thinking(Effort effort) {
		return switch (effort) {
			case QUICK -> GoogleGenAiThinkingLevel.LOW;
			case CAREFUL -> GoogleGenAiThinkingLevel.MEDIUM;
			case DEEP -> GoogleGenAiThinkingLevel.HIGH;
		};
	}

	private Duration timeout(Effort effort) {
		return effort == Effort.QUICK ? settings.quickTimeout() : settings.carefulTimeout();
	}

	/** Other failures may quote the story, which does not belong in a log. */
	private static String reason(ExecutionException e) {
		Throwable cause = NestedExceptionUtils.getMostSpecificCause(e);
		return cause instanceof ApiException refused ? refused.getMessage() : cause.getClass().getName();
	}
}
