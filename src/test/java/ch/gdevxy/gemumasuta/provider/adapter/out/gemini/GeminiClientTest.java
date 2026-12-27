package ch.gdevxy.gemumasuta.provider.adapter.out.gemini;

import static org.assertj.core.api.Assertions.assertThat;

import ch.gdevxy.gemumasuta.provider.Trouble;
import ch.gdevxy.gemumasuta.provider.adapter.out.ClientContract;
import ch.gdevxy.gemumasuta.provider.application.ClientFactory;
import java.util.List;
import org.junit.jupiter.api.Test;
import tools.jackson.databind.json.JsonMapper;

class GeminiClientTest extends ClientContract {

	private static final String QUOTA = "You exceeded your current quota, please check your plan and billing details. "
			+ "* Quota exceeded for metric: generativelanguage.googleapis.com/%s, limit: %d, model: a-model Please retry in 11.893074872s.";

	@Override
	protected ClientFactory factoryFor(String address) {
		return LocalGemini.at(address, TEXT_MODEL, IMAGE_MODEL);
	}

	@Override
	protected String written(String text) {
		return answer("{\"text\":%s}".formatted(JsonMapper.shared().writeValueAsString(text)));
	}

	@Override
	protected String painted(String base64) {
		return answer("{\"inlineData\":{\"mimeType\":\"image/png\",\"data\":\"%s\"}}".formatted(base64));
	}

	private static String answer(String part) {
		return """
				{"candidates":[{"content":{"role":"model","parts":[%s]},"finishReason":"STOP","index":0}],
				 "usageMetadata":{"promptTokenCount":1,"candidatesTokenCount":1,"totalTokenCount":2}}""".formatted(part);
	}

	@Override
	protected void assertWritingRequest(Request request) {
		assertThat(request.path()).isEqualTo("/v1beta/models/" + TEXT_MODEL + ":generateContent");
		assertThat(request.headers().getFirst("x-goog-api-key")).isEqualTo(KEY);
		assertThat(request.body().at("/systemInstruction/parts/0/text").asString()).isEqualTo("Be brief");
		assertThat(request.body().at("/generationConfig/thinkingConfig/thinkingLevel").asString()).isEqualTo("HIGH");
		assertThat(request.body().at("/generationConfig/maxOutputTokens").asInt()).isEqualTo(LONGEST_ANSWER);
		assertThat(request.body().at("/generationConfig/responseMimeType").asString()).isEqualTo("application/json");
		assertThat(request.body().path("generationConfig").toString()).contains("\"topic\"", "\"say\"");
	}

	@Override
	protected void assertPaintingRequest(Request request) {
		assertThat(request.path()).isEqualTo("/v1beta/models/" + IMAGE_MODEL + ":generateContent");
		assertThat(request.headers().getFirst("x-goog-api-key")).isEqualTo(KEY);
		assertThat(request.body().at("/contents/0/parts/0/text").asString()).isEqualTo("A tired foreman");
		assertThat(request.body().at("/generationConfig/imageConfig/aspectRatio").asString()).isEqualTo("3:4");
	}

	@Override
	protected void assertTrialRequest(Request request) {
		assertThat(request.path()).isEqualTo("/v1beta/models");
		assertThat(request.headers().getFirst("x-goog-api-key")).isEqualTo(KEY);
		assertThat(request.headers().getFirst("X-Server-Timeout")).isEqualTo("10");
	}

	@Override
	protected List<Answer> refusedKey() {
		return List.of(
				refusal(400, "INVALID_ARGUMENT", "API key not valid. Please pass a valid API key."),
				refusal(400, "INVALID_ARGUMENT", "API key expired. Please renew the API key."),
				refusal(401, "UNAUTHENTICATED", "Request had invalid authentication credentials."),
				refusal(403, "PERMISSION_DENIED", "Your API key was reported as leaked. Please use another API key."));
	}

	@Override
	protected List<Answer> notAllowed() {
		return List.of(
				refusal(403, "PERMISSION_DENIED", "Your project has been denied access. Please contact support."),
				refusal(403, "PERMISSION_DENIED", "FREE_TIER_VERIFICATION_REQUIRED"),
				refusal(403, "PERMISSION_DENIED", "The provided API key has an IP address restriction. The originating IP address of the call violates this restriction."),
				new Answer(403, "{}"));
	}

	@Override
	protected List<Answer> usedUpForToday() {
		return List.of(refusal(429, "RESOURCE_EXHAUSTED", QUOTA.formatted("generate_requests_per_model_per_day", 250)));
	}

	@Test
	void a_key_without_billing_is_recognised() {
		assertTrouble(List.of(
				refusal(429, "RESOURCE_EXHAUSTED", QUOTA.formatted("generate_content_free_tier_requests", 0)),
				refusal(429, "RESOURCE_EXHAUSTED", QUOTA.formatted("generate_requests_per_model_per_day", 0)),
				refusal(400, "FAILED_PRECONDITION",
						"Gemini API free tier is not available in your country. Please enable billing on your project in Google AI Studio.")),
				Trouble.NO_BILLING);
	}

	@Override
	protected List<Answer> missingCredit() {
		return List.of(
				refusal(402, "RESOURCE_EXHAUSTED", "Your prepayment credits are depleted."),
				refusal(429, "RESOURCE_EXHAUSTED", "Your prepayment credits are depleted. Please go to AI Studio to manage your project and billing."),
				refusal(429, "RESOURCE_EXHAUSTED", "Your project has exceeded its monthly spending cap."));
	}

	@Override
	protected List<Answer> busy() {
		return List.of(
				refusal(429, "RESOURCE_EXHAUSTED", "You exceeded your current quota, please check your plan and billing details."),
				refusal(429, "RESOURCE_EXHAUSTED", QUOTA.formatted("generate_content_free_tier_requests", 10)),
				refusal(503, "UNAVAILABLE", "The model is overloaded. Please try again later."),
				new Answer(429, "{}"), new Answer(429, "No"));
	}

	@Override
	protected List<Answer> turnedDown() {
		return List.of(
				refusal(400, "INVALID_ARGUMENT", "Request contains an invalid argument: a story about billing."),
				refusal(404, "NOT_FOUND", "The model is not found."),
				new Answer(400, "{\"error\":{\"code\":400}}"), new Answer(400, "No"));
	}

	private static Answer refusal(int status, String name, String message) {
		return new Answer(status, "{\"error\":{\"code\":%d,\"status\":\"%s\",\"message\":\"%s\"}}".formatted(status, name, message));
	}
}
