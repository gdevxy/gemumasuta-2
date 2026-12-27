package ch.gdevxy.gemumasuta.assistant.adapter.out.writer;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.catchThrowableOfType;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

import ch.gdevxy.gemumasuta.assistant.application.AssistantSettings;
import ch.gdevxy.gemumasuta.assistant.domain.Assignment;
import ch.gdevxy.gemumasuta.assistant.domain.Effort;
import ch.gdevxy.gemumasuta.assistant.domain.Writer;
import ch.gdevxy.gemumasuta.assistant.domain.WriterUnavailableException;
import ch.gdevxy.gemumasuta.assistant.domain.answer.Answers;
import ch.gdevxy.gemumasuta.provider.AiAccess;
import ch.gdevxy.gemumasuta.provider.AiClient;
import ch.gdevxy.gemumasuta.provider.AiProvider;
import ch.gdevxy.gemumasuta.provider.Job;
import ch.gdevxy.gemumasuta.provider.Trouble;
import ch.gdevxy.gemumasuta.shared.GmId;
import java.time.Duration;
import java.util.ArrayList;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import java.util.concurrent.CompletableFuture;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.TimeUnit;
import java.util.function.Function;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.junit.jupiter.params.provider.NullSource;
import org.junit.jupiter.params.provider.ValueSource;
import org.springframework.ai.chat.messages.AssistantMessage;
import org.springframework.ai.chat.model.ChatModel;
import org.springframework.ai.chat.model.ChatResponse;
import org.springframework.ai.chat.model.Generation;
import org.springframework.ai.chat.prompt.ChatOptions;
import org.springframework.ai.chat.prompt.Prompt;
import org.springframework.ai.google.genai.GoogleGenAiChatOptions;
import org.springframework.ai.image.ImageModel;
import org.springframework.boot.test.system.CapturedOutput;
import org.springframework.boot.test.system.OutputCaptureExtension;

@ExtendWith(OutputCaptureExtension.class)
class ClientWriterTest {

	private static final GmId GM = new GmId(UUID.randomUUID());
	private static final Duration PLENTY = Duration.ofSeconds(20);
	private static final String STORY = "They say {hello}";

	private final AiAccess access = mock();
	private final FakeClient client = new FakeClient();

	@Test
	void an_answer_is_typed_and_asked_for_with_its_schema() {
		client.answers("{\"topic\":\"Rain\",\"say\":\"Still raining.\",\"how\":\"\"}");

		assertThat(writer(PLENTY).write(reply(Effort.QUICK))).isEqualTo(new Answers.Line("Rain", "Still raining.", ""));

		var asked = client.asked.getFirst();
		assertThat(asked.getSystemMessage().getText()).isEqualTo("Be brief");
		assertThat(asked.getUserMessage().getText()).isEqualTo(STORY);
		assertThat(((GoogleGenAiChatOptions) asked.getOptions()).getOutputSchema()).contains("\"topic\"", "\"say\"");
	}

	@ParameterizedTest
	@CsvSource({"GLANCE, LOW", "QUICK, LOW", "CAREFUL, MEDIUM", "DEEP, HIGH"})
	void the_effort_decides_how_long_it_thinks(Effort effort, AiClient.Thinking thinking) {
		client.answers("{\"topic\":\"Rain\",\"say\":\"Still raining.\",\"how\":\"\"}");

		writer(PLENTY).write(reply(effort));

		assertThat(client.thinking).isEqualTo(thinking);
		assertThat(client.longestAnswer).isEqualTo(4_000);
	}

	@ParameterizedTest
	@NullSource
	@ValueSource(strings = {"{\"topic\":", "{\"topic\":\"Rain\"}", "{\"topic\":\"Rain\",\"say\":null,\"how\":\"\"}", "", "null"})
	void an_answer_of_the_wrong_shape_is_unusable_after_a_single_call(String answer) {
		client.answers(answer);

		assertThat(failure(writer(PLENTY))).returns(true, WriterUnavailableException::charged).returns(true, WriterUnavailableException::worthRepeating);
		assertThat(client.asked).hasSize(1);
	}

	@ParameterizedTest
	@CsvSource({"KEY_REFUSED, false, false", "NOT_ALLOWED, false, false", "NO_BILLING, false, false", "DAY_USED_UP, false, false", "NO_CREDIT, false, false", "TURNED_DOWN, false, false", "BUSY, false, true", "UNREACHABLE, false, true", "UNKNOWN, true, true"})
	void only_unknown_trouble_costs_something_and_nothing_is_repeated_here(Trouble trouble, boolean charged, boolean worthRepeating) {
		client.failsWith(trouble);

		assertThat(failure(writer(PLENTY))).returns(charged, WriterUnavailableException::charged).returns(worthRepeating, WriterUnavailableException::worthRepeating);
		assertThat(client.asked).hasSize(1);
	}

	@Test
	void a_refused_key_is_named() {
		client.failsWith(Trouble.KEY_REFUSED);

		assertThat(failure(writer(PLENTY))).hasMessage("Gemini no longer accepts your key. Replace it under \"AI\" in the menu.");
	}

	@Test
	void missing_credit_is_named() {
		client.failsWith(Trouble.NO_CREDIT);

		assertThat(failure(writer(PLENTY))).hasMessage("Your credit at Gemini is used up. Add some there, or write with another key.");
	}

	@ParameterizedTest
	@CsvSource(delimiter = '|', value = {
			"GEMINI | NOT_ALLOWED | Gemini knows your key, but doesn't let it write yet. Check at Google AI Studio whether its project has to be verified or has a problem with billing.",
			"OPENAI | NOT_ALLOWED | OpenAI knows your key, but doesn't let it write yet. Verify your organisation there, or allow the key to write.",
			"GEMINI | NO_BILLING | Gemini asks for billing before it writes with your key. Turn it on at Google AI Studio, or write with another key.",
			"GEMINI | DAY_USED_UP | Your key has reached its limit at Gemini for today. Go on tomorrow, or write with another key.",
			"OPENAI | TURNED_DOWN | OpenAI turned this down. Put it differently, or write with another key."
	})
	void what_asking_again_would_not_change_says_what_would(AiProvider provider, Trouble trouble, String message) {
		client.provider = provider;
		client.failsWith(trouble);

		assertThat(failure(writer(PLENTY))).hasMessage(message);
	}

	@Test
	void trouble_is_logged_without_what_the_provider_said(CapturedOutput output) {
		client.failsWith(Trouble.TURNED_DOWN);

		failure(writer(PLENTY));

		assertThat(output).contains("TURNED_DOWN").doesNotContain(STORY);
	}

	@Test
	void waiting_ends_at_the_timeout_and_so_does_the_call() throws Exception {
		client.neverAnswers();

		assertThat(failure(writer(Duration.ofMillis(200)))).hasMessageContaining("too long").returns(true, WriterUnavailableException::charged);

		assertThat(client.hungUp.await(5, TimeUnit.SECONDS)).isTrue();
	}

	@Test
	void a_cancelled_piece_of_work_ends_its_call_and_stays_charged() throws Exception {
		client.neverAnswers();
		var ending = new CompletableFuture<WriterUnavailableException>();
		var work = Thread.ofVirtual().start(() -> ending.complete(failure(writer(PLENTY))));
		assertThat(client.started.await(5, TimeUnit.SECONDS)).isTrue();

		work.interrupt();

		assertThat(ending.get(5, TimeUnit.SECONDS)).hasMessageContaining("interrupted").returns(true, WriterUnavailableException::charged);
		assertThat(client.hungUp.await(5, TimeUnit.SECONDS)).isTrue();
	}

	@Test
	void a_writer_works_with_the_key_chosen_for_writing_and_closes_its_client() {
		when(access.has(GM, Job.WRITING)).thenReturn(true);

		assertThat(writers(PLENTY).available(GM)).isTrue();
		writer(PLENTY).close();

		assertThat(client.closed).isEqualTo(1);
	}

	@Test
	void without_a_key_there_is_no_writer() {
		var stranger = new GmId(UUID.randomUUID());
		when(access.open(stranger, Job.WRITING)).thenReturn(Optional.empty());

		assertThat(writers(PLENTY).available(stranger)).isFalse();
		assertThat(writers(PLENTY).of(stranger)).isEmpty();
	}

	@Test
	void what_others_wait_for_has_a_short_time_of_its_own() {
		client.answers("{\"topic\":\"Rain\",\"say\":\"Still raining.\",\"how\":\"\"}");
		when(access.open(GM, Job.WRITING)).thenReturn(Optional.of(client));

		try (var writer = new ClientWriters(access, new AssistantSettings(1, Duration.ZERO, PLENTY, PLENTY, 1)).of(GM).orElseThrow()) {
			assertThat(catchThrowableOfType(WriterUnavailableException.class, () -> writer.write(reply(Effort.GLANCE)))).isNotNull();
			assertThat(writer.write(reply(Effort.QUICK)).topic()).isEqualTo("Rain");
		}
	}

	private static Assignment<Answers.Line> reply(Effort effort) {
		return new Assignment<>(Answers.Line.class, effort, 4_000, "Be brief", STORY);
	}

	private static WriterUnavailableException failure(Writer writer) {
		return catchThrowableOfType(WriterUnavailableException.class, () -> writer.write(reply(Effort.QUICK)));
	}

	private Writer writer(Duration timeout) {
		when(access.open(GM, Job.WRITING)).thenReturn(Optional.of(client));
		return writers(timeout).of(GM).orElseThrow();
	}

	private ClientWriters writers(Duration timeout) {
		return new ClientWriters(access, new AssistantSettings(1, timeout, timeout, timeout, 1));
	}

	private static class FakeClient implements AiClient {

		private final List<Prompt> asked = new ArrayList<>();
		private final CountDownLatch started = new CountDownLatch(1);
		private final CountDownLatch hungUp = new CountDownLatch(1);
		private Function<Prompt, ChatResponse> answer;
		private AiProvider provider = AiProvider.GEMINI;
		private Trouble trouble = Trouble.UNKNOWN;
		private Thinking thinking;
		private int longestAnswer;
		private int closed;

		void answers(String text) {
			answer = _ -> new ChatResponse(List.of(new Generation(new AssistantMessage(text))));
		}

		void failsWith(Trouble trouble) {
			this.trouble = trouble;
			answer = prompt -> {
				throw new IllegalStateException("The provider quotes " + prompt.getUserMessage().getText());
			};
		}

		void neverAnswers() {
			answer = _ -> {
				started.countDown();
				try {
					new CountDownLatch(1).await();
				} catch (InterruptedException _) {
					hungUp.countDown();
				}
				throw new IllegalStateException("hung up");
			};
		}

		@Override
		public AiProvider provider() {
			return provider;
		}

		@Override
		public ChatModel chat() {
			return new ChatModel() {

				@Override
				public ChatOptions getOptions() {
					return GoogleGenAiChatOptions.builder().model("a-model").build();
				}

				@Override
				public ChatResponse call(Prompt prompt) {
					asked.add(prompt);
					return answer.apply(prompt);
				}
			};
		}

		@Override
		public ChatOptions.Builder<?> writing(Thinking thinking, int longestAnswer) {
			this.thinking = thinking;
			this.longestAnswer = longestAnswer;
			return GoogleGenAiChatOptions.builder().maxOutputTokens(longestAnswer);
		}

		@Override
		public ImageModel images() {
			throw new UnsupportedOperationException();
		}

		@Override
		public Trouble troubleIn(Throwable cause) {
			return trouble;
		}

		@Override
		public void close() {
			closed++;
		}
	}
}
