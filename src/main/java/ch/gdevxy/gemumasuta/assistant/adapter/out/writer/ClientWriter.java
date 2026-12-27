package ch.gdevxy.gemumasuta.assistant.adapter.out.writer;

import ch.gdevxy.gemumasuta.assistant.application.AssistantSettings;
import ch.gdevxy.gemumasuta.assistant.domain.Assignment;
import ch.gdevxy.gemumasuta.assistant.domain.Effort;
import ch.gdevxy.gemumasuta.assistant.domain.Writer;
import ch.gdevxy.gemumasuta.assistant.domain.WriterUnavailableException;
import ch.gdevxy.gemumasuta.provider.AiClient;
import ch.gdevxy.gemumasuta.provider.AiClient.Thinking;
import java.time.Duration;
import java.util.List;
import java.util.concurrent.ExecutionException;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.TimeoutException;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.ai.chat.client.ChatClient;
import org.springframework.ai.chat.messages.SystemMessage;
import org.springframework.ai.chat.messages.UserMessage;
import org.springframework.ai.converter.BeanOutputConverter;
import tools.jackson.databind.DeserializationFeature;
import tools.jackson.databind.json.JsonMapper;

@Slf4j
@RequiredArgsConstructor
class ClientWriter implements Writer {

	/** Without this, a missing text would silently become null. */
	private static final JsonMapper STRICT = JsonMapper.builder()
			.enable(DeserializationFeature.FAIL_ON_MISSING_CREATOR_PROPERTIES, DeserializationFeature.FAIL_ON_NULL_CREATOR_PROPERTIES,
					DeserializationFeature.FAIL_ON_NULL_FOR_PRIMITIVES)
			.disable(DeserializationFeature.FAIL_ON_UNKNOWN_PROPERTIES)
			.build();

	private final AiClient client;
	private final AssistantSettings settings;
	private final ExecutorService threads;

	@Override
	public <T> T write(Assignment<T> assignment) {
		var answer = askInTime(assignment);
		if (answer == null) {
			throw WriterUnavailableException.unusable();
		}
		return answer;
	}

	/** Interrupting its virtual thread closes the connection. */
	private <T> T askInTime(Assignment<T> assignment) {
		var answer = threads.submit(() -> ask(assignment));
		var timeout = timeout(assignment.effort());
		try {
			return answer.get(timeout.toMillis(), TimeUnit.MILLISECONDS);
		} catch (TimeoutException e) {
			log.warn("No {} within {}", assignment.answer().getSimpleName(), timeout);
			throw WriterUnavailableException.tooSlow(e);
		} catch (ExecutionException e) {
			throw failure(assignment, e.getCause());
		} catch (InterruptedException e) {
			Thread.currentThread().interrupt();
			throw WriterUnavailableException.interrupted(e);
		} finally {
			answer.cancel(true);
		}
	}

	private <T> T ask(Assignment<T> assignment) {
		return ChatClient.create(client.chat()).prompt()
				.messages(List.of(new SystemMessage(assignment.instructions()), new UserMessage(assignment.material())))
				.options(client.writing(thinking(assignment.effort()), assignment.longestAnswer()))
				.call()
				.entity(new BeanOutputConverter<>(assignment.answer(), STRICT), answer -> answer.useProviderStructuredOutput());
	}

	private static Thinking thinking(Effort effort) {
		return switch (effort) {
			case GLANCE, QUICK -> Thinking.LOW;
			case CAREFUL -> Thinking.MEDIUM;
			case DEEP -> Thinking.HIGH;
		};
	}

	private Duration timeout(Effort effort) {
		return switch (effort) {
			case GLANCE -> settings.glanceTimeout();
			case QUICK -> settings.quickTimeout();
			case CAREFUL, DEEP -> settings.carefulTimeout();
		};
	}

	/** Logs only what kind of failure it was, because its message may quote the story. */
	private WriterUnavailableException failure(Assignment<?> assignment, Throwable cause) {
		var trouble = client.troubleIn(cause);
		log.warn("No {} from {}: {}, {}", assignment.answer().getSimpleName(), client.provider(), trouble, cause.getClass().getName());
		return switch (trouble) {
			case KEY_REFUSED -> WriterUnavailableException.keyRefused(client.provider(), cause);
			case NO_CREDIT -> WriterUnavailableException.noCredit(client.provider(), cause);
			case NOT_ALLOWED -> WriterUnavailableException.notAllowed(client.provider(), cause);
			case NO_BILLING -> WriterUnavailableException.noBilling(client.provider(), cause);
			case DAY_USED_UP -> WriterUnavailableException.dayUsedUp(client.provider(), cause);
			case TURNED_DOWN -> WriterUnavailableException.refused(client.provider(), cause);
			case BUSY, UNREACHABLE -> WriterUnavailableException.busy(cause);
			case UNKNOWN -> WriterUnavailableException.unusable(cause);
		};
	}

	@Override
	public void close() {
		client.close();
	}
}
