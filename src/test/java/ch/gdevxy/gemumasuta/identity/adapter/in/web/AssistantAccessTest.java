package ch.gdevxy.gemumasuta.identity.adapter.in.web;

import static ch.gdevxy.gemumasuta.identity.adapter.in.web.AssistantFlow.CLAUDE;
import static ch.gdevxy.gemumasuta.identity.adapter.in.web.AssistantFlow.STATE_OF_THE_ASSISTANT;
import static ch.gdevxy.gemumasuta.identity.adapter.in.web.AssistantFlow.VERIFIER;
import static ch.gdevxy.gemumasuta.identity.adapter.in.web.AssistantFlow.challenge;
import static ch.gdevxy.gemumasuta.identity.adapter.in.web.AssistantFlow.parameter;
import static ch.gdevxy.gemumasuta.identity.adapter.in.web.AssistantFlow.question;
import static ch.gdevxy.gemumasuta.identity.adapter.in.web.AssistantFlow.questionWithoutScopeAndChallenge;
import static ch.gdevxy.gemumasuta.identity.adapter.in.web.AssistantFlow.registration;
import static ch.gdevxy.gemumasuta.identity.adapter.in.web.AssistantFlow.tokens;
import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.contains;
import static org.hamcrest.Matchers.containsInAnyOrder;
import static org.hamcrest.Matchers.startsWith;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.user;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.redirectedUrl;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import ch.gdevxy.gemumasuta.identity.IdentityTest;
import ch.gdevxy.gemumasuta.identity.application.SignIn;
import ch.gdevxy.gemumasuta.identity.domain.Account;
import ch.gdevxy.gemumasuta.identity.domain.Connections;
import ch.gdevxy.gemumasuta.identity.domain.ExternalIdentity;
import ch.gdevxy.gemumasuta.shared.GmId;
import com.jayway.jsonpath.JsonPath;
import java.util.List;
import java.util.UUID;
import java.util.concurrent.Callable;
import java.util.concurrent.CyclicBarrier;
import java.util.concurrent.Executors;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.RepeatedTest;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.context.annotation.Import;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.mock.web.MockHttpServletResponse;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;

@IdentityTest
@Import(TimeForLimits.class)
class AssistantAccessTest {

	@Autowired
	MockMvc http;
	@Autowired
	SignIn signIn;
	@Autowired
	Connections connections;
	@Autowired
	JdbcClient jdbc;

	private AssistantFlow assistant;
	private GmId gm;

	@BeforeEach
	void signUp() {
		assistant = new AssistantFlow(http);
		gm = signIn.with(new ExternalIdentity("test", UUID.randomUUID().toString()), new Account.Profile("Nova", null)).id();
	}

	@Test
	void an_assistant_registers_asks_and_receives_access() throws Exception {
		var clientId = assistant.register(CLAUDE);
		var location = assistant.answer(clientId, assistant.askFor(clientId, CLAUDE, gm), gm);
		assertThat(location).startsWith(CLAUDE + "?");
		assertThat(parameter(location, "state")).isEqualTo(STATE_OF_THE_ASSISTANT);

		var response = assistant.exchange(clientId, parameter(location, "code"), CLAUDE, VERIFIER);

		assertThat(response.getStatus()).isEqualTo(200);
		assertThat(response.getHeader("Cache-Control")).contains("no-store");
		assertThat(JsonPath.<Integer>read(response.getContentAsString(), "$.expires_in")).isBetween(3590, 3600);
		assertThat(tokens(response).refresh()).isNotBlank();
		assertThat(connections.using(tokens(response).access())).hasValueSatisfying(connection -> {
			assertThat(connection.gm()).isEqualTo(gm);
			assertThat(connection.host()).isEqualTo("claude.ai");
		});
	}

	@Test
	void access_is_renewed_without_a_secret() throws Exception {
		var clientId = assistant.register(CLAUDE);
		var first = assistant.allow(clientId, assistant.askFor(clientId, CLAUDE, gm), gm);

		var response = assistant.renew(clientId, first.refresh());

		assertThat(response.getStatus()).isEqualTo(200);
		var second = tokens(response);
		assertThat(second.access()).isNotEqualTo(first.access());
		assertThat(second.refresh()).isNotEqualTo(first.refresh());
		assertThat(connections.using(first.access())).isEmpty();
		assertThat(connections.using(second.access())).isPresent();
	}

	@Test
	void a_refresh_token_works_once_and_its_reuse_ends_the_connection() throws Exception {
		var clientId = assistant.register(CLAUDE);
		var first = assistant.allow(clientId, assistant.askFor(clientId, CLAUDE, gm), gm);
		var second = tokens(assistant.renew(clientId, first.refresh()));

		assertInvalidGrant(assistant.renew(clientId, first.refresh()));

		assertInvalidGrant(assistant.renew(clientId, second.refresh()));
		assertThat(connections.using(second.access())).isEmpty();
		assertThat(connections.of(gm)).isEmpty();
	}

	@RepeatedTest(5)
	void two_renewals_at_once_leave_no_connection() throws Exception {
		var clientId = assistant.register(CLAUDE);
		var first = assistant.allow(clientId, assistant.askFor(clientId, CLAUDE, gm), gm);

		var answers = atOnce(() -> assistant.renew(clientId, first.refresh()));

		assertThat(answers).extracting(MockHttpServletResponse::getStatus).contains(400).doesNotContain(500);
		assertThat(connections.of(gm)).isEmpty();
	}

	@RepeatedTest(5)
	void a_code_used_twice_at_once_leaves_no_connection() throws Exception {
		var clientId = assistant.register(CLAUDE);
		var code = parameter(assistant.answer(clientId, assistant.askFor(clientId, CLAUDE, gm), gm), "code");

		var answers = atOnce(() -> assistant.exchange(clientId, code, CLAUDE, VERIFIER));

		assertThat(answers).extracting(MockHttpServletResponse::getStatus).contains(400).doesNotContain(500);
		assertThat(connections.of(gm)).isEmpty();
	}

	@RepeatedTest(5)
	void a_question_answered_twice_at_once_gives_access_once() throws Exception {
		var clientId = assistant.register(CLAUDE);
		var state = assistant.askFor(clientId, CLAUDE, gm);

		var answers = atOnce(() -> http.perform(post("/oauth2/authorize").with(user(gm.value().toString()))
				.param("client_id", clientId).param("state", state).param("scope", "stories")).andReturn().getResponse());

		assertThat(answers).extracting(MockHttpServletResponse::getStatus).containsOnly(302);
		assertThat(answers).extracting(MockHttpServletResponse::getRedirectedUrl).containsOnlyOnce("/connect?failed");
		var location = answers.stream().map(MockHttpServletResponse::getRedirectedUrl).filter(url -> url.startsWith(CLAUDE)).findFirst().orElseThrow();
		assertThat(assistant.exchange(clientId, parameter(location, "code"), CLAUDE, VERIFIER).getStatus()).isEqualTo(200);
	}

	@Test
	void another_assistant_cannot_renew() throws Exception {
		var refresh = assistant.connect(CLAUDE, gm).refresh();

		assertInvalidGrant(assistant.renew(assistant.register(CLAUDE), refresh));
	}

	@Test
	void an_unknown_assistant_cannot_renew() throws Exception {
		var response = assistant.renew("unknown", assistant.connect(CLAUDE, gm).refresh());

		assertThat(response.getStatus()).isEqualTo(401);
		assertThat(JsonPath.<String>read(response.getContentAsString(), "$.error")).isEqualTo("invalid_client");
	}

	@Test
	void a_hash_from_the_database_opens_nothing() throws Exception {
		var clientId = assistant.register(CLAUDE);
		assistant.allow(clientId, assistant.askFor(clientId, CLAUDE, gm), gm);
		var hash = jdbc.sql("SELECT refresh_hash FROM identity.connection WHERE account_id = :gm").param("gm", gm.value()).query(String.class).single();

		assertInvalidGrant(assistant.renew(clientId, hash));
		assertInvalidGrant(assistant.renew(clientId, "sha256:" + hash));
	}

	@ParameterizedTest
	@ValueSource(strings = {"https://claude.ai/api/mcp/auth_callback", "http://localhost:3118/callback", "http://127.0.0.1:19876/callback"})
	void access_may_be_sent_to(String redirectUri) throws Exception {
		http.perform(registration("{\"redirect_uris\": [\"%s\"]}".formatted(redirectUri))).andExpect(status().isCreated());
	}

	@ParameterizedTest
	@ValueSource(strings = {
			"https://evil.example/cb", "https://claude.ai.evil.example/api/mcp/auth_callback", "http://claude.ai/api/mcp/auth_callback",
			"https://localhost/cb", "http://localhost@evil.example/cb", "opencode://callback", "http://localhost/cb#x",
			"http://localhost/cb?next=x", "http://localhost.evil.example/cb", "http://user@localhost/cb", "//localhost/cb", "http://localhost/ü", ""})
	void access_is_never_sent_to(String redirectUri) throws Exception {
		http.perform(registration("{\"redirect_uris\": [\"http://localhost/cb\", \"%s\"]}".formatted(redirectUri)))
				.andExpect(status().isBadRequest())
				.andExpect(jsonPath("$.error").value("invalid_redirect_uri"));
	}

	@Test
	void a_registration_says_where_access_goes() throws Exception {
		http.perform(registration("{\"client_name\": \"Nowhere\"}"))
				.andExpect(status().isBadRequest())
				.andExpect(jsonPath("$.error").value("invalid_redirect_uri"));
	}

	@Test
	void localhost_may_use_another_port_than_it_registered() throws Exception {
		var clientId = assistant.register("http://localhost:3118/callback");

		http.perform(question(clientId, "http://localhost:4000/callback").with(user(gm.value().toString())))
				.andExpect(status().isFound())
				.andExpect(header().string("Location", startsWith("http://localhost/connect?")));
	}

	@ParameterizedTest
	@ValueSource(strings = {"http://localhost:3118/other", "http://127.0.0.1:3118/callback", "https://claude.ai/api/mcp/auth_callback", "https://evil.example/callback"})
	void localhost_may_not_use_another_path(String redirectUri) throws Exception {
		var clientId = assistant.register("http://localhost:3118/callback");

		http.perform(question(clientId, redirectUri).with(user(gm.value().toString())))
				.andExpect(redirectedUrl("/connect?failed"));
	}

	@Test
	void a_request_that_does_not_say_where_access_goes_is_refused() throws Exception {
		var clientId = assistant.register(CLAUDE);

		http.perform(get("/oauth2/authorize").queryParam("response_type", "code").queryParam("client_id", clientId).queryParam("scope", "stories")
						.queryParam("code_challenge", challenge(VERIFIER)).queryParam("code_challenge_method", "S256").with(user(gm.value().toString())))
				.andExpect(redirectedUrl("/connect?failed"));
	}

	@Test
	void an_unknown_assistant_cannot_ask_and_nothing_it_sent_is_repeated() throws Exception {
		http.perform(question("unknown", "https://evil.example/cb")).andExpect(redirectedUrl("/connect?failed"));
		http.perform(get("/oauth2/authorize").queryParam("redirect_uri", "https://evil.example/cb")).andExpect(redirectedUrl("/connect?failed"));
	}

	@Test
	void an_assistant_with_an_impossible_name_is_unknown() throws Exception {
		var refresh = assistant.connect(CLAUDE, gm).refresh();

		http.perform(question("nul\0", CLAUDE)).andExpect(redirectedUrl("/connect?failed"));
		http.perform(post("/oauth2/authorize").with(user(gm.value().toString())).param("client_id", "nul\0").param("state", "nul\0").param("scope", "stories"))
				.andExpect(redirectedUrl("/connect?failed"));
		assertThat(assistant.renew("nul\0", refresh).getStatus()).isEqualTo(400);
		assertThat(assistant.exchange("nul\0", "code", CLAUDE, VERIFIER).getStatus()).isEqualTo(400);
	}

	@ParameterizedTest
	@ValueSource(strings = {"nul\0", "line\nbreak"})
	void a_state_of_the_assistant_with_control_characters_is_refused(String state) throws Exception {
		http.perform(question(assistant.register(CLAUDE), CLAUDE).with(user(gm.value().toString())).with(request -> {
			request.setParameter("state", state);
			return request;
		})).andExpect(redirectedUrl("/connect?failed"));
	}

	@ParameterizedTest
	@ValueSource(strings = {"nul\0", "short", "0123456789012345678901234567890123456789012345678901234567890123"})
	void a_code_challenge_that_is_none_is_refused(String challenge) throws Exception {
		assertRefused(questionWithoutScopeAndChallenge(assistant.register(CLAUDE), CLAUDE).queryParam("scope", "stories")
				.queryParam("code_challenge", challenge).queryParam("code_challenge_method", "S256"), "invalid_request");
	}

	@ParameterizedTest
	@ValueSource(strings = {"/oauth2/jwks", "/.well-known/openid-configuration", "/oauth2/introspect", "/oauth2/revoke", "/userinfo"})
	void everything_else_stays_closed(String path) throws Exception {
		http.perform(get(path)).andExpect(status().isUnauthorized());
		http.perform(get(path).with(user(gm.value().toString()))).andExpect(status().isForbidden());
	}

	@Test
	void a_request_without_a_code_challenge_is_refused() throws Exception {
		var clientId = assistant.register(CLAUDE);

		assertRefused(questionWithoutScopeAndChallenge(clientId, CLAUDE).queryParam("scope", "stories"), "invalid_request");
	}

	@Test
	void a_plain_code_challenge_is_refused() throws Exception {
		var clientId = assistant.register(CLAUDE);

		assertRefused(questionWithoutScopeAndChallenge(clientId, CLAUDE).queryParam("scope", "stories")
				.queryParam("code_challenge", VERIFIER).queryParam("code_challenge_method", "plain"), "invalid_request");
	}

	@Test
	void a_request_for_another_resource_is_refused() throws Exception {
		var clientId = assistant.register(CLAUDE);

		assertRefused(question(clientId, CLAUDE).queryParam("resource", "https://other.example"), "invalid_target");
		assertRefused(question(clientId, CLAUDE).queryParam("resource", "http://localhost/mcp", "https://other.example"), "invalid_target");
		http.perform(question(clientId, CLAUDE).queryParam("resource", "http://localhost/mcp").with(user(gm.value().toString())))
				.andExpect(header().string("Location", startsWith("http://localhost/connect?")));
	}

	@Test
	void a_request_without_a_scope_is_refused() throws Exception {
		var clientId = assistant.register(CLAUDE);

		assertRefused(questionWithoutScopeAndChallenge(clientId, CLAUDE)
				.queryParam("code_challenge", challenge(VERIFIER)).queryParam("code_challenge_method", "S256"), "invalid_scope");
	}

	@Test
	void a_request_for_more_rights_is_refused() throws Exception {
		var clientId = assistant.register(CLAUDE);

		assertRefused(questionWithoutScopeAndChallenge(clientId, CLAUDE).queryParam("scope", "stories admin")
				.queryParam("code_challenge", challenge(VERIFIER)).queryParam("code_challenge_method", "S256"), "invalid_scope");
	}

	@Test
	void the_question_is_asked_again_although_it_was_answered_before() throws Exception {
		var clientId = assistant.register(CLAUDE);
		assistant.allow(clientId, assistant.askFor(clientId, CLAUDE, gm), gm);

		http.perform(question(clientId, CLAUDE).with(user(gm.value().toString())))
				.andExpect(status().isFound())
				.andExpect(header().string("Location", startsWith("http://localhost/connect?")));
	}

	@Test
	void nobody_can_answer_for_somebody_else() throws Exception {
		var clientId = assistant.register(CLAUDE);
		var state = assistant.askFor(clientId, CLAUDE, gm);
		var other = signIn.with(new ExternalIdentity("test", UUID.randomUUID().toString()), new Account.Profile("Kestrel", null)).id();

		http.perform(post("/oauth2/authorize").with(user(other.value().toString()))
						.param("client_id", clientId).param("state", state).param("scope", "stories"))
				.andExpect(redirectedUrl("/connect?failed"));
	}

	@Test
	void a_code_works_once() throws Exception {
		var clientId = assistant.register(CLAUDE);
		var code = parameter(assistant.answer(clientId, assistant.askFor(clientId, CLAUDE, gm), gm), "code");
		var issued = tokens(assistant.exchange(clientId, code, CLAUDE, VERIFIER));

		assertInvalidGrant(assistant.exchange(clientId, code, CLAUDE, VERIFIER));

		assertThat(connections.using(issued.access())).isEmpty();
	}

	@Test
	void a_code_needs_the_verifier_it_was_asked_with() throws Exception {
		var clientId = assistant.register(CLAUDE);
		var code = parameter(assistant.answer(clientId, assistant.askFor(clientId, CLAUDE, gm), gm), "code");

		assertInvalidGrant(assistant.exchange(clientId, code, CLAUDE, VERIFIER + "x"));

		assertThat(connections.of(gm)).isEmpty();
	}

	@Test
	void a_code_is_only_good_for_the_assistant_and_address_it_was_issued_to() throws Exception {
		var clientId = assistant.register("http://localhost:3118/callback");
		var code = parameter(assistant.answer(clientId, assistant.askFor(clientId, "http://localhost:3118/callback", gm), gm), "code");

		assertInvalidGrant(assistant.exchange(clientId, code, "http://localhost:4000/callback", VERIFIER));
		assertInvalidGrant(assistant.exchange(assistant.register(CLAUDE), code, "http://localhost:3118/callback", VERIFIER));

		assertThat(connections.of(gm)).isEmpty();
	}

	@Test
	void a_registration_gets_no_secret_and_no_other_rights_whatever_it_asks_for() throws Exception {
		http.perform(registration("""
				{"client_name": "Greedy", "redirect_uris": ["http://localhost/cb"], "token_endpoint_auth_method": "client_secret_basic",
				 "grant_types": ["client_credentials"], "scope": "admin", "jwks_uri": "http://evil.example/keys"}"""))
				.andExpect(status().isCreated())
				.andExpect(jsonPath("$.token_endpoint_auth_method").value("none"))
				.andExpect(jsonPath("$.client_secret").doesNotExist())
				.andExpect(jsonPath("$.grant_types", containsInAnyOrder("authorization_code", "refresh_token")))
				.andExpect(jsonPath("$.jwks_uri").doesNotExist())
				.andExpect(jsonPath("$.scope").value("stories"));
	}

	@Test
	void the_name_of_an_assistant_is_kept_short_and_readable() throws Exception {
		assertThat(nameAfterRegistering("  opencode\\u0000\\u202e\\n ")).isEqualTo("opencode");
		assertThat(nameAfterRegistering("x".repeat(200))).isEqualTo("x".repeat(60));
		assertThat(nameAfterRegistering("  ")).isEqualTo("An assistant");
	}

	@Test
	void the_database_never_holds_a_usable_token() throws Exception {
		var clientId = assistant.register(CLAUDE);
		var location = assistant.answer(clientId, assistant.askFor(clientId, CLAUDE, gm), gm);
		var first = tokens(assistant.exchange(clientId, parameter(location, "code"), CLAUDE, VERIFIER));
		var second = tokens(assistant.renew(clientId, first.refresh()));

		var stored = jdbc.sql("SELECT c::text FROM identity.connection c UNION ALL SELECT s::text FROM identity.spent_refresh_token s").query(String.class).list();

		assertThat(stored).hasSizeGreaterThanOrEqualTo(2).allSatisfy(row -> assertThat(row)
				.doesNotContain(parameter(location, "code"), first.access(), first.refresh(), second.access(), second.refresh()));
	}

	@Test
	void the_metadata_names_the_public_address() throws Exception {
		http.perform(get("http://backend.internal/.well-known/oauth-authorization-server"))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.issuer").value("http://localhost"))
				.andExpect(jsonPath("$.authorization_endpoint").value("http://localhost/oauth2/authorize"))
				.andExpect(jsonPath("$.token_endpoint").value("http://localhost/oauth2/token"))
				.andExpect(jsonPath("$.registration_endpoint").value("http://localhost/oauth2/register"))
				.andExpect(jsonPath("$.code_challenge_methods_supported", contains("S256")))
				.andExpect(jsonPath("$.token_endpoint_auth_methods_supported", contains("none")))
				.andExpect(jsonPath("$.grant_types_supported", contains("authorization_code", "refresh_token")))
				.andExpect(jsonPath("$.introspection_endpoint").doesNotExist())
				.andExpect(jsonPath("$.scopes_supported", contains("stories")));
	}

	@ParameterizedTest
	@ValueSource(strings = {"/oauth2/introspect", "/oauth2/revoke", "/oauth2/par", "/oauth2/device_authorization"})
	void what_assistants_do_not_need_is_closed(String path) throws Exception {
		var tokens = assistant.connect(CLAUDE, gm);

		http.perform(post(path).param("grant_type", "refresh_token").param("client_id", assistant.register(CLAUDE)).param("token", tokens.access()))
				.andExpect(status().is4xxClientError());

		assertThat(connections.using(tokens.access())).isPresent();
	}

	private String nameAfterRegistering(String name) throws Exception {
		var answer = http.perform(registration("{\"client_name\": \"%s\", \"redirect_uris\": [\"http://localhost/cb\"]}".formatted(name)))
				.andExpect(status().isCreated()).andReturn().getResponse().getContentAsString();
		return JsonPath.read(answer, "$.client_name");
	}

	private void assertRefused(MockHttpServletRequestBuilder request, String error) throws Exception {
		var location = http.perform(request.with(user(gm.value().toString())))
				.andExpect(status().isFound())
				.andReturn().getResponse().getRedirectedUrl();
		assertThat(location).startsWith(CLAUDE + "?");
		assertThat(parameter(location, "error")).isEqualTo(error);
		assertThat(parameter(location, "state")).isEqualTo(STATE_OF_THE_ASSISTANT);
		assertThat(parameter(location, "code")).isNull();
	}

	private static void assertInvalidGrant(MockHttpServletResponse response) throws Exception {
		assertThat(response.getStatus()).isEqualTo(400);
		assertThat(JsonPath.<String>read(response.getContentAsString(), "$.error")).isEqualTo("invalid_grant");
	}

	private static List<MockHttpServletResponse> atOnce(Callable<MockHttpServletResponse> request) throws Exception {
		var start = new CyclicBarrier(2);
		Callable<MockHttpServletResponse> together = () -> {
			start.await();
			return request.call();
		};
		try (var threads = Executors.newFixedThreadPool(2)) {
			var first = threads.submit(together);
			var second = threads.submit(together);
			return List.of(first.get(), second.get());
		}
	}
}
