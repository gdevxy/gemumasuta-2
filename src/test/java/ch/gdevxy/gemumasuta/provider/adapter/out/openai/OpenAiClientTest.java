package ch.gdevxy.gemumasuta.provider.adapter.out.openai;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatCode;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import ch.gdevxy.gemumasuta.provider.adapter.out.ClientContract;
import ch.gdevxy.gemumasuta.provider.application.ClientFactory;
import com.openai.errors.PermissionDeniedException;
import java.util.List;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import tools.jackson.databind.json.JsonMapper;

class OpenAiClientTest extends ClientContract {

	@Override
	protected ClientFactory factoryFor(String address) {
		return LocalOpenAi.at(address, TEXT_MODEL, IMAGE_MODEL);
	}

	@Override
	protected String written(String text) {
		return """
				{"id":"1","object":"chat.completion","created":1,"model":"%s",
				 "choices":[{"index":0,"finish_reason":"stop","message":{"role":"assistant","content":%s}}],
				 "usage":{"prompt_tokens":1,"completion_tokens":1,"total_tokens":2}}""".formatted(TEXT_MODEL, JsonMapper.shared().writeValueAsString(text));
	}

	@Override
	protected String painted(String base64) {
		return "{\"created\":1,\"data\":[{\"b64_json\":\"%s\"}]}".formatted(base64);
	}

	@Override
	protected void assertWritingRequest(Request request) {
		assertThat(request.path()).isEqualTo("/v1/chat/completions");
		assertThat(request.headers().getFirst("Authorization")).isEqualTo("Bearer " + KEY);
		assertThat(request.body().path("model").asString()).isEqualTo(TEXT_MODEL);
		assertThat(request.body().path("reasoning_effort").asString()).isEqualTo("high");
		assertThat(request.body().path("max_completion_tokens").asInt()).isEqualTo(LONGEST_ANSWER);
		assertThat(request.body().at("/response_format/type").asString()).isEqualTo("json_schema");
		assertThat(request.body().path("response_format").toString()).contains("\"topic\"", "\"say\"");
	}

	@Override
	protected void assertPaintingRequest(Request request) {
		assertThat(request.path()).isEqualTo("/v1/images/generations");
		assertThat(request.headers().getFirst("Authorization")).isEqualTo("Bearer " + KEY);
		assertThat(request.body().path("model").asString()).isEqualTo(IMAGE_MODEL);
		assertThat(request.body().path("prompt").asString()).isEqualTo("A tired foreman");
		assertThat(request.body().path("size").asString()).isEqualTo("1024x1536");
		assertThat(request.body().path("quality").asString()).isEqualTo("medium");
	}

	@Override
	protected void assertTrialRequest(Request request) {
		assertThat(request.path()).isEqualTo("/v1/models");
		assertThat(request.headers().getFirst("Authorization")).isEqualTo("Bearer " + KEY);
		assertThat(request.headers().getFirst("X-Stainless-Timeout")).isEqualTo("10");
	}

	@Override
	protected List<Answer> refusedKey() {
		return List.of(refusal(401, "invalid_api_key"), new Answer(401, "{}"));
	}

	@Override
	protected List<Answer> notAllowed() {
		return List.of(
				says(403, "Your organization must be verified to use the model `an-image-model`. Please go to: https://platform.openai.com/settings/organization/general "
						+ "and click on Verify Organization. If you just verified, it can take up to 15 minutes for access to propagate."),
				says(400, "Your organization must be verified to use this model."),
				refusal(401, "missing_scope"), missingScope(401, "model.request"), missingScope(403, "model.request"),
				says(401, "You must be a member of an organization to use the API"),
				says(401, "Your request IP does not match the configured IP allowlist for your project or organization."),
				refusal(403, "model_not_found"), refusal(404, "model_not_found"), refusal(403, "unsupported_country_region_territory"), new Answer(403, "{}"));
	}

	@Override
	protected List<Answer> usedUpForToday() {
		return List.of(new Answer(429, """
				{"error":{"message":"Rate limit reached for a-model in organization org-1 on requests per day (RPD): Limit 200, Used 200, Requested 1.",
				 "type":"requests","param":null,"code":"rate_limit_exceeded"}}"""));
	}

	@Override
	protected List<Answer> missingCredit() {
		return List.of(refusal(402, "payment_required"), refusal(429, "insufficient_quota"), refusal(429, "credit_balance_exhausted"),
				refusal(429, "organization_spend_limit_exceeded"), refusal(429, "project_spend_limit_exceeded"),
				refusal(429, "api_key_spend_limit_exceeded"), refusal(429, "organization_usage_limit_exceeded"));
	}

	@Override
	protected List<Answer> busy() {
		return List.of(refusal(429, "rate_limit_exceeded"), refusal(429, "slow_down"), refusal(503, "server_is_overloaded"));
	}

	@Override
	protected List<Answer> turnedDown() {
		return List.of(refusal(400, "moderation_blocked"), refusal(403, "misalignment_policy_violation"), refusal(404, "not_found"),
				new Answer(400, "{\"error\":{\"message\":\"No\",\"code\":400}}"), new Answer(400, "{\"error\":\"No\"}"), new Answer(400, "No"));
	}

	@ParameterizedTest
	@ValueSource(ints = {401, 403})
	void a_known_key_that_may_not_list_models_passes_the_trial(int status) {
		for (var answer : List.of(refusal(status, "missing_scope"), missingScope(status, "api.model.read"))) {
			assertThatCode(() -> tryOut(answer)).as(answer.toString()).doesNotThrowAnyException();
		}
	}

	@Test
	void a_key_from_a_country_that_is_not_served_fails_the_trial() {
		assertThatThrownBy(() -> tryOut(refusal(403, "unsupported_country_region_territory"))).isInstanceOf(PermissionDeniedException.class);
	}

	private static Answer missingScope(int status, String scope) {
		return says(status, "You have insufficient permissions for this operation. Missing scopes: %s.".formatted(scope));
	}

	/** Not every refusal has a code. */
	private static Answer says(int status, String message) {
		return new Answer(status, "{\"error\":{\"message\":\"%s\",\"type\":\"invalid_request_error\",\"param\":null,\"code\":null}}".formatted(message));
	}

	private static Answer refusal(int status, String code) {
		return new Answer(status, "{\"error\":{\"message\":\"No\",\"type\":\"some_error\",\"param\":null,\"code\":\"%s\"}}".formatted(code));
	}
}
