package ch.gdevxy.gemumasuta.identity.adapter.in.web;

import static ch.gdevxy.gemumasuta.identity.adapter.in.web.AssistantFlow.CLAUDE;
import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.allOf;
import static org.hamcrest.Matchers.contains;
import static org.hamcrest.Matchers.containsString;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.request;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.cookie;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import ch.gdevxy.gemumasuta.identity.IdentityTest;
import ch.gdevxy.gemumasuta.identity.application.SignIn;
import ch.gdevxy.gemumasuta.identity.domain.Account;
import ch.gdevxy.gemumasuta.identity.domain.Connections;
import ch.gdevxy.gemumasuta.identity.domain.ExternalIdentity;
import ch.gdevxy.gemumasuta.shared.GmId;
import ch.gdevxy.gemumasuta.shared.Language;
import java.time.Duration;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.context.annotation.Import;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpMethod;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.security.core.Authentication;
import org.springframework.security.oauth2.core.OAuth2AuthenticatedPrincipal;
import org.springframework.test.context.TestPropertySource;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@IdentityTest
@Import({TimeForLimits.class, AssistantDoorTest.BehindTheDoor.class})
@TestPropertySource(properties = "spring.ai.mcp.server.enabled=false")
class AssistantDoorTest {

	private static final String WHERE_TO_GET_ACCESS = "resource_metadata=\"http://localhost/.well-known/oauth-protected-resource/mcp\", scope=\"stories\"";

	@Autowired
	MockMvc http;
	@Autowired
	SignIn signIn;
	@Autowired
	Connections connections;
	@Autowired
	JdbcClient jdbc;
	@Autowired
	TimeForLimits.PassingTime time;

	private AssistantFlow assistant;
	private GmId gm;

	@BeforeEach
	void signUp() {
		assistant = new AssistantFlow(http);
		gm = signIn.with(new ExternalIdentity("test", UUID.randomUUID().toString()), new Account.Profile("Nova", null)).id();
	}

	@ParameterizedTest
	@ValueSource(strings = {"POST", "GET", "DELETE"})
	void without_access_the_answer_says_where_to_get_it(String method) throws Exception {
		http.perform(request(HttpMethod.valueOf(method), "http://backend.internal/mcp"))
				.andExpect(status().isUnauthorized())
				.andExpect(header().string("WWW-Authenticate", "Bearer " + WHERE_TO_GET_ACCESS));
	}

	@ParameterizedTest
	@ValueSource(strings = {"POST", "GET", "DELETE"})
	void with_access_the_tools_know_whose_assistant_it_is(String method) throws Exception {
		var access = assistant.connect(CLAUDE, gm).access();

		http.perform(request(HttpMethod.valueOf(method), "/mcp").header(HttpHeaders.AUTHORIZATION, "Bearer " + access))
				.andExpect(status().isOk())
				.andExpect(content().string(gm.value() + " Claude"))
				.andExpect(cookie().doesNotExist("SESSION"))
				.andExpect(result -> assertThat(result.getRequest().getSession(false)).isNull());
	}

	@Test
	void the_tools_know_the_usual_language_as_soon_as_it_is_chosen() throws Exception {
		var access = assistant.connect(CLAUDE, gm).access();

		signIn.change(gm, "Nova", null, Language.FRENCH, null);

		call(access).andExpect(content().string(gm.value() + " Claude fr"));
	}

	@ParameterizedTest
	@ValueSource(strings = {"/.well-known/oauth-protected-resource/mcp", "/.well-known/oauth-protected-resource"})
	void the_door_describes_itself_with_the_public_address(String path) throws Exception {
		http.perform(get("http://backend.internal" + path))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.resource").value("http://localhost/mcp"))
				.andExpect(jsonPath("$.authorization_servers", contains("http://localhost")))
				.andExpect(jsonPath("$.scopes_supported", contains("stories")))
				.andExpect(jsonPath("$.bearer_methods_supported", contains("header")))
				.andExpect(jsonPath("$.tls_client_certificate_bound_access_tokens").doesNotExist());
	}

	@Test
	void a_session_cookie_does_not_open_it() throws Exception {
		var csrf = http.perform(get("/api/sign-in-options")).andReturn().getResponse().getCookie("XSRF-TOKEN");
		var session = http.perform(post("/api/sign-in/local").cookie(csrf).header("X-XSRF-TOKEN", csrf.getValue())).andReturn().getResponse().getCookie("SESSION");
		http.perform(get("/api/me").cookie(session)).andExpect(status().isOk());

		http.perform(post("/mcp").cookie(session, csrf).header("X-XSRF-TOKEN", csrf.getValue())).andExpect(status().isUnauthorized());
	}

	@Test
	void access_does_not_open_the_rest() throws Exception {
		var access = assistant.connect(CLAUDE, gm).access();

		http.perform(get("/api/me").header(HttpHeaders.AUTHORIZATION, "Bearer " + access)).andExpect(status().isUnauthorized());
		http.perform(get("/api/connections").header(HttpHeaders.AUTHORIZATION, "Bearer " + access)).andExpect(status().isUnauthorized());
	}

	@Test
	void expired_access_is_refused() throws Exception {
		var access = assistant.connect(CLAUDE, gm).access();
		jdbc.sql("UPDATE identity.connection SET access_expires_at = now() - INTERVAL '1 second' WHERE account_id = :gm").param("gm", gm.value()).update();

		assertRefused(access);
	}

	@Test
	void access_ends_with_its_connection() throws Exception {
		var access = assistant.connect(CLAUDE, gm).access();
		call(access).andExpect(status().isOk());

		connections.end(gm, connections.of(gm).getFirst().id());

		assertRefused(access);
	}

	@Test
	void only_access_opens_it_and_only_in_the_header() throws Exception {
		var tokens = assistant.connect(CLAUDE, gm);

		assertRefused(tokens.refresh());
		http.perform(post("/mcp").queryParam("access_token", tokens.access())).andExpect(status().isUnauthorized());
		http.perform(post("/mcp").param("access_token", tokens.access())).andExpect(status().isUnauthorized());
	}

	@Test
	void too_many_requests_of_one_connection_wait() throws Exception {
		var busy = assistant.connect(CLAUDE, gm).access();
		var other = assistant.connect(CLAUDE, gm).access();
		time.stop();
		try {
			for (int i = 0; i < 120; i++) {
				call(busy).andExpect(status().isOk());
			}

			call(busy).andExpect(status().isTooManyRequests()).andExpect(header().string("Retry-After", "60"));
			http.perform(delete("/mcp").header(HttpHeaders.AUTHORIZATION, "Bearer " + busy)).andExpect(status().isTooManyRequests());
			call(other).andExpect(status().isOk());
			time.pass(Duration.ofMinutes(1));
			call(busy).andExpect(status().isOk());
		} finally {
			time.goOn();
		}
	}

	@Test
	void renewing_does_not_reset_the_limit() throws Exception {
		var clientId = AssistantFlow.clientOf(CLAUDE);
		var first = assistant.allow(clientId, assistant.askFor(clientId, CLAUDE, gm), gm);
		time.stop();
		try {
			for (int i = 0; i < 120; i++) {
				call(first.access()).andExpect(status().isOk());
			}

			call(AssistantFlow.tokens(assistant.renew(clientId, first.refresh())).access()).andExpect(status().isTooManyRequests());
		} finally {
			time.goOn();
		}
	}

	private ResultActions call(String access) throws Exception {
		return http.perform(post("/mcp").header(HttpHeaders.AUTHORIZATION, "Bearer " + access));
	}

	private void assertRefused(String token) throws Exception {
		call(token).andExpect(status().isUnauthorized())
				.andExpect(header().string("WWW-Authenticate", allOf(containsString("error=\"invalid_token\""), containsString(WHERE_TO_GET_ACCESS))));
	}

	@RestController
	static class BehindTheDoor {

		@RequestMapping("/mcp")
		String whose(Authentication caller) {
			var principal = (OAuth2AuthenticatedPrincipal) caller.getPrincipal();
			Language language = principal.getAttribute("language");
			return caller.getName() + " " + principal.getAttribute("assistant") + (language == null ? "" : " " + language.code());
		}
	}
}
