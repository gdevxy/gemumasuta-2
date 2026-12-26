package ch.gdevxy.gemumasuta.identity.adapter.in.web;

import static ch.gdevxy.gemumasuta.identity.adapter.in.web.AssistantFlow.CHATGPT;
import static ch.gdevxy.gemumasuta.identity.adapter.in.web.AssistantFlow.CLAUDE;
import static ch.gdevxy.gemumasuta.identity.adapter.in.web.AssistantFlow.STATE_OF_THE_ASSISTANT;
import static ch.gdevxy.gemumasuta.identity.adapter.in.web.AssistantFlow.clientOf;
import static ch.gdevxy.gemumasuta.identity.adapter.in.web.AssistantFlow.parameter;
import static ch.gdevxy.gemumasuta.identity.adapter.in.web.AssistantFlow.question;
import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.user;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.cookie;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.redirectedUrl;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import ch.gdevxy.gemumasuta.identity.IdentityTest;
import ch.gdevxy.gemumasuta.identity.application.SignIn;
import ch.gdevxy.gemumasuta.identity.domain.Account;
import ch.gdevxy.gemumasuta.identity.domain.ExternalIdentity;
import ch.gdevxy.gemumasuta.shared.GmId;
import jakarta.servlet.http.Cookie;
import java.net.URI;
import java.util.UUID;
import java.util.stream.Stream;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.junit.jupiter.params.provider.ValueSource;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.context.annotation.Import;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.mock.web.MockHttpServletResponse;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;
import org.springframework.test.web.servlet.request.RequestPostProcessor;

@IdentityTest
@Import(TimeForLimits.class)
class QuestionTest {

	private static final String LOCAL = "http://localhost:3118/callback";
	private static final String SIGN_IN = "/sign-in?connecting";
	private static final String FAILED = "/connect?failed";

	@Autowired
	MockMvc http;
	@Autowired
	SignIn signIn;

	private AssistantFlow assistant;
	private GmId gm;

	@BeforeEach
	void signUp() {
		assistant = new AssistantFlow(http);
		gm = account("Nova");
	}

	@Test
	void whoever_is_signed_out_signs_in_first_and_returns_to_the_same_question() throws Exception {
		var asked = http.perform(question(clientOf(CLAUDE), CLAUDE)).andExpect(redirectedUrl(SIGN_IN)).andReturn();
		var session = signInLocally(asked.getResponse().getCookie("SESSION"));

		var next = http.perform(get("/oauth2/continue").cookie(session)).andExpect(status().isFound()).andReturn().getResponse().getRedirectedUrl();

		assertThat(next).isEqualTo(asked.getRequest().getRequestURI() + "?" + asked.getRequest().getQueryString());
		var question = http.perform(get(URI.create(next)).cookie(session)).andExpect(status().isFound()).andReturn().getResponse().getRedirectedUrl();
		assertThat(question).startsWith("http://localhost/connect?");
		http.perform(get("/api/connections/question").queryParam("state", parameter(question, "state")).cookie(session)).andExpect(status().isOk());
	}

	@Test
	void signing_in_with_a_provider_returns_to_the_question_too() throws Exception {
		var request = asked("/oauth2/authorize", "client_id=x");
		var response = new MockHttpServletResponse();
		ReturnToQuestion.remember(request, _ -> true);

		SecurityConfiguration.goOn(request, response);

		assertThat(response.getRedirectedUrl()).isEqualTo("/oauth2/authorize?client_id=x");
		assertThat(request.getSession().getMaxInactiveInterval()).isEqualTo(30 * 24 * 60 * 60);
	}

	@Test
	void the_question_is_returned_to_only_once() throws Exception {
		var asked = http.perform(question(clientOf(CLAUDE), CLAUDE)).andReturn();
		var session = signInLocally(asked.getResponse().getCookie("SESSION"));
		http.perform(get("/oauth2/continue").cookie(session)).andExpect(status().isFound());

		http.perform(get("/oauth2/continue").cookie(session)).andExpect(redirectedUrl("/"));
	}

	@Test
	void only_an_address_of_our_own_is_ever_returned_to() {
		for (var path : new String[] {"//evil.example", "https://evil.example/oauth2/authorize", "/\\evil.example", "/oauth2/authorize/../../evil"}) {
			var request = asked(path, "client_id=x");

			ReturnToQuestion.remember(request, _ -> true);

			assertThat(ReturnToQuestion.next(request)).isEqualTo("/");
		}
	}

	@Test
	void signing_in_without_a_question_ends_on_the_stories() throws Exception {
		http.perform(get("/oauth2/continue")).andExpect(status().isFound()).andExpect(redirectedUrl("/"));
	}

	@Test
	void the_question_names_who_asks_and_where_access_goes() throws Exception {
		var chatgpt = assistant.askFor(clientOf(CHATGPT), CHATGPT, gm);
		var claudeCode = assistant.askFor(clientOf(LOCAL), LOCAL, gm);

		read(chatgpt, gm).andExpect(status().isOk())
				.andExpect(jsonPath("$.assistant").value("ChatGPT"))
				.andExpect(jsonPath("$.host").value("chatgpt.com"))
				.andExpect(jsonPath("$.onThisComputer").value(false));
		read(claudeCode, gm).andExpect(status().isOk())
				.andExpect(jsonPath("$.assistant").value("Claude Code"))
				.andExpect(jsonPath("$.host").value("localhost"))
				.andExpect(jsonPath("$.onThisComputer").value(true));
	}

	@Test
	void somebody_elses_question_is_not_found() throws Exception {
		var state = assistant.askFor(clientOf(CLAUDE), CLAUDE, gm);

		read(state, account("Kestrel")).andExpect(status().isNotFound());
	}

	@Test
	void an_answered_question_is_not_found() throws Exception {
		var clientId = clientOf(CLAUDE);
		var state = assistant.askFor(clientId, CLAUDE, gm);
		assistant.answer(clientId, state, gm);

		read(state, gm).andExpect(status().isNotFound());
	}

	@Test
	void refusing_tells_the_assistant() throws Exception {
		var clientId = clientOf(CLAUDE);
		var state = assistant.askFor(clientId, CLAUDE, gm);

		var location = http.perform(post("/oauth2/authorize").with(user(gm.value().toString())).param("client_id", clientId).param("state", state))
				.andExpect(status().isFound()).andReturn().getResponse().getRedirectedUrl();

		assertThat(location).startsWith(CLAUDE + "?");
		assertThat(parameter(location, "error")).isEqualTo("access_denied");
		assertThat(parameter(location, "iss")).isEqualTo("http://localhost");
		assertThat(parameter(location, "state")).isEqualTo(STATE_OF_THE_ASSISTANT);
		read(state, gm).andExpect(status().isNotFound());
	}

	@Test
	void answering_after_the_session_ended_leads_to_signing_in() throws Exception {
		var clientId = clientOf(CLAUDE);
		var state = assistant.askFor(clientId, CLAUDE, gm);

		var answer = http.perform(post("/oauth2/authorize").param("client_id", clientId).param("state", state).param("scope", "stories"))
				.andExpect(status().isFound()).andExpect(redirectedUrl(SIGN_IN)).andReturn().getResponse();

		read(state, gm).andExpect(status().isOk());
		var next = http.perform(get("/oauth2/continue").cookie(answer.getCookie("SESSION"))).andReturn().getResponse().getRedirectedUrl();
		assertThat(next).startsWith("/connect?");
		assertThat(parameter(next, "client_id")).isEqualTo(clientId);
		assertThat(parameter(next, "scope")).isEqualTo("stories");
		assertThat(parameter(next, "state")).isEqualTo(state);
	}

	@ParameterizedTest
	@CsvSource({"client_id, state, x", "state, client_id, https://claude.ai/oauth/mcp-oauth-client-metadata"})
	void an_answer_that_was_never_ours_is_not_kept(String broken, String intact, String good) throws Exception {
		for (var value : new String[] {"x".repeat(65), "with space", "nul\0", "<b>", ""}) {
			http.perform(post("/oauth2/authorize").param(broken, value).param(intact, good))
					.andExpect(redirectedUrl(FAILED)).andExpect(cookie().doesNotExist("SESSION"));
		}
		http.perform(post("/oauth2/authorize").param(intact, good)).andExpect(redirectedUrl(FAILED)).andExpect(cookie().doesNotExist("SESSION"));
	}

	@Test
	void a_question_that_is_far_too_long_is_not_kept() throws Exception {
		http.perform(question(clientOf(CLAUDE), CLAUDE).queryParam("more", "x".repeat(4096)))
				.andExpect(redirectedUrl(FAILED)).andExpect(cookie().doesNotExist("SESSION"));
	}

	@ParameterizedTest
	@ValueSource(strings = {"https://evil.example", "null", "http://localhost.evil.example", "http://localhost:81", "https://localhost", ""})
	void a_foreign_page_cannot_answer_nor_sign_anybody_out(String origin) throws Exception {
		var clientId = clientOf(CLAUDE);
		var state = assistant.askFor(clientId, CLAUDE, gm);
		var answer = post("/oauth2/authorize").header("Origin", origin).param("client_id", clientId).param("state", state).param("scope", "stories");

		http.perform(answer).andExpect(redirectedUrl(FAILED)).andExpect(cookie().doesNotExist("SESSION"));
		http.perform(answer.with(user(gm.value().toString()))).andExpect(redirectedUrl(FAILED));

		read(state, gm).andExpect(status().isOk());
	}

	@Test
	void our_own_page_can_answer() throws Exception {
		var clientId = clientOf(CLAUDE);
		var state = assistant.askFor(clientId, CLAUDE, gm);

		var location = http.perform(post("/oauth2/authorize").header("Origin", "http://localhost").with(user(gm.value().toString()))
				.param("client_id", clientId).param("state", state).param("scope", "stories")).andReturn().getResponse().getRedirectedUrl();

		assertThat(location).startsWith(CLAUDE + "?code=");
	}

	@Test
	void a_question_nobody_can_have_asked_is_not_found() throws Exception {
		read("nul\0", gm).andExpect(status().isNotFound());
	}

	private GmId account(String name) {
		return signIn.with(new ExternalIdentity("test", UUID.randomUUID().toString()), new Account.Profile(name, null)).id();
	}

	private ResultActions read(String state, GmId reader) throws Exception {
		return http.perform(get("/api/connections/question").queryParam("state", state).with(user(reader.value().toString())));
	}

	private static MockHttpServletRequest asked(String path, String query) {
		var request = new MockHttpServletRequest("GET", path);
		request.setQueryString(query);
		return request;
	}

	private Cookie signInLocally(Cookie visitor) throws Exception {
		return http.perform(post("/api/sign-in/local").with(csrfCookie(visitor))).andExpect(status().isOk()).andReturn().getResponse().getCookie("SESSION");
	}

	private RequestPostProcessor csrfCookie(Cookie... others) throws Exception {
		var token = http.perform(get("/api/sign-in-options")).andReturn().getResponse().getCookie("XSRF-TOKEN");
		return request -> {
			request.setCookies(Stream.concat(Stream.of(token), Stream.of(others)).toArray(Cookie[]::new));
			request.addHeader("X-XSRF-TOKEN", token.getValue());
			return request;
		};
	}
}
