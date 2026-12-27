package ch.gdevxy.gemumasuta.provider.adapter.out.gemini;

import ch.gdevxy.gemumasuta.provider.AiClient;
import ch.gdevxy.gemumasuta.provider.AiProvider;
import ch.gdevxy.gemumasuta.provider.Trouble;
import ch.gdevxy.gemumasuta.provider.adapter.out.Causes;
import com.google.genai.Client;
import com.google.genai.errors.ApiException;
import com.google.genai.types.HttpOptions;
import com.google.genai.types.ListModelsConfig;
import java.time.Duration;
import java.util.regex.Pattern;
import lombok.RequiredArgsConstructor;
import org.springframework.ai.chat.model.ChatModel;
import org.springframework.ai.chat.model.ChatResponse;
import org.springframework.ai.chat.prompt.ChatOptions;
import org.springframework.ai.chat.prompt.Prompt;
import org.springframework.ai.google.genai.GoogleGenAiChatModel;
import org.springframework.ai.google.genai.GoogleGenAiChatOptions;
import org.springframework.ai.google.genai.common.GoogleGenAiThinkingLevel;
import org.springframework.ai.google.genai.image.GoogleGenAiImageConnectionDetails;
import org.springframework.ai.google.genai.image.GoogleGenAiImageModel;
import org.springframework.ai.google.genai.image.GoogleGenAiImageOptions;
import org.springframework.ai.image.ImageModel;
import org.springframework.ai.image.ImagePrompt;
import org.springframework.core.retry.RetryPolicy;
import org.springframework.core.retry.RetryTemplate;

@RequiredArgsConstructor
class GeminiClient implements AiClient {

	private static final String PORTRAIT = "3:4";
	private static final Duration TRIAL = Duration.ofSeconds(10);
	private static final Pattern NOTHING_ALLOWED_FOR_FREE = Pattern.compile("limit: 0\\b(?!\\.\\d)");
	private static final Pattern ABOUT_THE_KEY = Pattern.compile("API key\\b[^.]*\\b(leaked|blocked|expired|invalid|not valid)", Pattern.CASE_INSENSITIVE);
	private static final RetryTemplate ONCE = new RetryTemplate(RetryPolicy.withMaxRetries(0));

	private final Client google;
	private final GeminiSettings settings;

	@Override
	public AiProvider provider() {
		return AiProvider.GEMINI;
	}

	@Override
	public ChatModel chat() {
		return new WholeSchemaChatModel(GoogleGenAiChatModel.builder().genAiClient(google).retryTemplate(ONCE)
				.options(GoogleGenAiChatOptions.builder().model(settings.textModel()).build())
				.build());
	}

	@Override
	public ChatOptions.Builder<?> writing(Thinking thinking, int longestAnswer) {
		var level = switch (thinking) {
			case LOW -> GoogleGenAiThinkingLevel.LOW;
			case MEDIUM -> GoogleGenAiThinkingLevel.MEDIUM;
			case HIGH -> GoogleGenAiThinkingLevel.HIGH;
		};
		return GoogleGenAiChatOptions.builder().model(settings.textModel()).thinkingLevel(level).maxOutputTokens(longestAnswer);
	}

	/** Spring AI forgets the proportions as soon as a prompt has options of its own, and every prompt made from a text has some. */
	@Override
	public ImageModel images() {
		var portrait = GoogleGenAiImageOptions.builder().model(settings.imageModel()).aspectRatio(PORTRAIT).build();
		var model = new GoogleGenAiImageModel(GoogleGenAiImageConnectionDetails.builder().genAiClient(google).build(), portrait, ONCE);
		return prompt -> model.call(new ImagePrompt(prompt.getInstructions(), portrait));
	}

	void listModels() {
		var brief = HttpOptions.builder().timeout(Math.toIntExact(TRIAL.toMillis())).build();
		google.models.list(ListModelsConfig.builder().pageSize(1).httpOptions(brief).build());
	}

	@Override
	public Trouble troubleIn(Throwable cause) {
		return Causes.find(ApiException.class, cause).map(GeminiClient::trouble)
				.orElseGet(() -> Causes.neverSent(cause) ? Trouble.UNREACHABLE : Trouble.UNKNOWN);
	}

	/** Google tells some of them apart only in the text. Its ordinary "too many requests" also mentions billing. */
	private static Trouble trouble(ApiException refusal) {
		var text = refusal.message();
		return switch (refusal.code()) {
			case 401 -> Trouble.KEY_REFUSED;
			case 402 -> Trouble.NO_CREDIT;
			case 403 -> ABOUT_THE_KEY.matcher(text).find() ? Trouble.KEY_REFUSED : Trouble.NOT_ALLOWED;
			case 429 -> tooMuch(text);
			case 503 -> Trouble.BUSY;
			case 400 -> {
				if (text.contains("API key")) {
					yield Trouble.KEY_REFUSED;
				}
				boolean needsBilling = "FAILED_PRECONDITION".equals(refusal.status()) && text.contains("billing");
				yield needsBilling ? Trouble.NO_BILLING : Trouble.TURNED_DOWN;
			}
			default -> refusal.code() >= 400 && refusal.code() < 500 ? Trouble.TURNED_DOWN : Trouble.UNKNOWN;
		};
	}

	/** A key without billing hears that its limit is 0, also when only pictures cost something. */
	private static Trouble tooMuch(String text) {
		if (text.contains("credits are depleted") || text.contains("spending cap")) {
			return Trouble.NO_CREDIT;
		}
		if (NOTHING_ALLOWED_FOR_FREE.matcher(text).find()) {
			return Trouble.NO_BILLING;
		}
		return text.contains("per_day") || text.contains("per day") ? Trouble.DAY_USED_UP : Trouble.BUSY;
	}

	@Override
	public void close() {
		google.close();
	}

	private record WholeSchemaChatModel(GoogleGenAiChatModel model) implements ChatModel {

		@Override
		public ChatOptions getOptions() {
			return model.getOptions();
		}

		@Override
		public ChatResponse call(Prompt prompt) {
			if (prompt.getOptions() instanceof GoogleGenAiChatOptions options && options.getOutputSchema() != null) {
				var whole = options.mutate().outputSchema(WholeSchema.of(options.getOutputSchema())).build();
				return model.call(new Prompt(prompt.getInstructions(), whole));
			}
			return model.call(prompt);
		}
	}
}
