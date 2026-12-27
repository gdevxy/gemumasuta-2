package ch.gdevxy.gemumasuta.provider.adapter.out.openai;

import ch.gdevxy.gemumasuta.provider.AiClient;
import ch.gdevxy.gemumasuta.provider.AiProvider;
import ch.gdevxy.gemumasuta.provider.Trouble;
import ch.gdevxy.gemumasuta.provider.adapter.out.Causes;
import com.openai.client.OpenAIClient;
import com.openai.core.RequestOptions;
import com.openai.errors.OpenAIInvalidDataException;
import com.openai.errors.OpenAIServiceException;
import java.time.Duration;
import java.util.Locale;
import java.util.Set;
import java.util.regex.Pattern;
import lombok.RequiredArgsConstructor;
import org.springframework.ai.chat.model.ChatModel;
import org.springframework.ai.chat.model.ChatResponse;
import org.springframework.ai.chat.prompt.ChatOptions;
import org.springframework.ai.chat.prompt.Prompt;
import org.springframework.ai.image.ImageModel;
import org.springframework.ai.openai.OpenAiChatModel;
import org.springframework.ai.openai.OpenAiChatOptions;
import org.springframework.ai.openai.OpenAiImageModel;
import org.springframework.ai.openai.OpenAiImageOptions;

@RequiredArgsConstructor
class OpenAiClient implements AiClient {

	private static final String PORTRAIT = "1152x1536";
	private static final String QUALITY = "medium";
	private static final Duration TRIAL = Duration.ofSeconds(10);

	private static final Set<String> NOTHING_LEFT_TO_SPEND = Set.of("insufficient_quota", "credit_balance_exhausted",
			"organization_spend_limit_exceeded", "project_spend_limit_exceeded", "api_key_spend_limit_exceeded", "organization_usage_limit_exceeded");
	private static final String AGAINST_THE_RULES = "misalignment_policy_violation";
	private static final String MISSING_PERMISSION = "missing_scope";
	private static final String PERMISSION_TO_LIST = "api.model.read";
	private static final String UNKNOWN_MODEL = "model_not_found";
	private static final Pattern ABOUT_PERMISSION =
			Pattern.compile("must be verified|insufficient permissions|member of an organization", Pattern.CASE_INSENSITIVE);
	private static final Pattern ABOUT_THE_CALLER = Pattern.compile("\\bIP\\b");

	private final OpenAIClient openAi;
	private final OpenAiSettings settings;

	@Override
	public AiProvider provider() {
		return AiProvider.OPENAI;
	}

	/** Without its asynchronous side, the model would open a second client that nobody closes. */
	@Override
	public ChatModel chat() {
		return new StrictChatModel(OpenAiChatModel.builder().openAiClient(openAi).openAiClientAsync(openAi.async())
				.options(OpenAiChatOptions.builder().model(settings.textModel()).build())
				.build());
	}

	@Override
	public ChatOptions.Builder<?> writing(Thinking thinking, int longestAnswer) {
		return OpenAiChatOptions.builder().model(settings.textModel())
				.reasoningEffort(thinking.name().toLowerCase(Locale.ROOT))
				.maxCompletionTokens(longestAnswer);
	}

	@Override
	public ImageModel images() {
		return OpenAiImageModel.builder().openAiClient(openAi)
				.options(OpenAiImageOptions.builder().model(settings.imageModel()).size(PORTRAIT).quality(QUALITY).build())
				.build();
	}

	/** A key may be restricted to painting and writing. OpenAI then refuses the list, but only for keys that it knows. */
	void tryKey() {
		try {
			openAi.models().list(RequestOptions.builder().timeout(TRIAL).build());
		} catch (OpenAIServiceException refusal) {
			if (!lacksPermissionToList(refusal)) {
				throw refusal;
			}
		}
	}

	private static boolean lacksPermissionToList(OpenAIServiceException refusal) {
		return code(refusal).equals(MISSING_PERMISSION) || String.valueOf(refusal.getMessage()).contains(PERMISSION_TO_LIST);
	}

	@Override
	public Trouble troubleIn(Throwable cause) {
		return Causes.find(OpenAIServiceException.class, cause).map(OpenAiClient::trouble)
				.orElseGet(() -> Causes.neverSent(cause) ? Trouble.UNREACHABLE : Trouble.UNKNOWN);
	}

	/** A key is to blame only for a 401, and not even for each of them. Not every refusal has a code. */
	private static Trouble trouble(OpenAIServiceException refusal) {
		var code = code(refusal);
		var text = String.valueOf(refusal.getMessage());
		if (refusal.statusCode() < 429 && (code.equals(MISSING_PERMISSION) || ABOUT_PERMISSION.matcher(text).find())) {
			return Trouble.NOT_ALLOWED;
		}
		return switch (refusal.statusCode()) {
			case 401 -> ABOUT_THE_CALLER.matcher(text).find() ? Trouble.NOT_ALLOWED : Trouble.KEY_REFUSED;
			case 402 -> Trouble.NO_CREDIT;
			case 403 -> code.equals(AGAINST_THE_RULES) ? Trouble.TURNED_DOWN : Trouble.NOT_ALLOWED;
			case 404 -> code.equals(UNKNOWN_MODEL) ? Trouble.NOT_ALLOWED : Trouble.TURNED_DOWN;
			case 429 -> {
				if (NOTHING_LEFT_TO_SPEND.contains(code)) {
					yield Trouble.NO_CREDIT;
				}
				yield text.contains("per day") ? Trouble.DAY_USED_UP : Trouble.BUSY;
			}
			case 503 -> Trouble.BUSY;
			default -> refusal.statusCode() >= 400 && refusal.statusCode() < 500 ? Trouble.TURNED_DOWN : Trouble.UNKNOWN;
		};
	}

	/** The library throws when the code is not a text. */
	private static String code(OpenAIServiceException refusal) {
		try {
			return refusal.code().orElse("");
		} catch (OpenAIInvalidDataException _) {
			return "";
		}
	}

	@Override
	public void close() {
		openAi.close();
	}

	private record StrictChatModel(OpenAiChatModel model) implements ChatModel {

		@Override
		public ChatOptions getOptions() {
			return model.getOptions();
		}

		@Override
		public ChatResponse call(Prompt prompt) {
			if (prompt.getOptions() instanceof OpenAiChatOptions options && options.getOutputSchema() != null) {
				var strict = options.mutate().outputSchema(StrictSchema.of(options.getOutputSchema())).build();
				return model.call(new Prompt(prompt.getInstructions(), strict));
			}
			return model.call(prompt);
		}
	}
}
