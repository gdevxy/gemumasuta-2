package ch.gdevxy.gemumasuta.identity.adapter.in.web;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.contains;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.user;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.cookie;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import ch.gdevxy.gemumasuta.identity.IdentityTest;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.MediaType;
import org.springframework.mock.web.MockHttpSession;
import org.springframework.security.core.context.SecurityContext;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.request.RequestPostProcessor;

@IdentityTest
class SessionTest {

	@Autowired
	MockMvc http;

	@Test
	void the_sign_in_options_are_public_and_hand_out_the_csrf_cookie() throws Exception {
		http.perform(get("/api/sign-in-options"))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.providers", contains("google", "github")))
				.andExpect(jsonPath("$.local").value(true))
				.andExpect(cookie().exists("XSRF-TOKEN"))
				.andExpect(cookie().httpOnly("XSRF-TOKEN", false));
	}

	@ParameterizedTest
	@ValueSource(strings = {"/api/me", "/api/campaigns", "/api/unknown", "/", "/login"})
	void a_signed_out_visitor_gets_a_problem_instead_of_a_redirect(String path) throws Exception {
		http.perform(get(path))
				.andExpect(status().isUnauthorized())
				.andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_PROBLEM_JSON))
				.andExpect(jsonPath("$.status").value(401))
				.andExpect(jsonPath("$.detail").value("Please sign in."));
	}

	@ParameterizedTest
	@ValueSource(strings = {"/api/pictures/x", "/api/table/x", "/api/table/x/stream"})
	void what_the_contract_marks_public_is_not_stopped(String path) throws Exception {
		http.perform(get(path)).andExpect(status().isNotFound());
	}

	@Test
	void health_is_public() throws Exception {
		http.perform(get("/actuator/health")).andExpect(status().isOk());
	}

	@Test
	void a_write_without_the_csrf_header_is_refused() throws Exception {
		http.perform(post("/api/sign-in/local"))
				.andExpect(status().isForbidden())
				.andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_PROBLEM_JSON));
	}

	@Test
	void the_cookie_value_is_accepted_as_the_csrf_header() throws Exception {
		http.perform(post("/api/sign-in/local").with(csrfCookie())).andExpect(status().isOk());
	}

	@Test
	void signing_in_locally_always_opens_the_same_account_until_signing_out() throws Exception {
		var session = signInLocally(new MockHttpSession());
		var again = signInLocally(new MockHttpSession());

		assertThat(nameOfPrincipal(session)).isEqualTo(nameOfPrincipal(again));
		http.perform(get("/api/me").session(session))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.name").value("Local game master"))
				.andExpect(jsonPath("$.email").isEmpty());

		http.perform(post("/api/sign-out").session(session).with(csrfCookie())).andExpect(status().isNoContent());
		assertThat(session.isInvalid()).isTrue();
	}

	@Test
	void signing_in_changes_the_session_id() throws Exception {
		var session = new MockHttpSession();
		var before = session.getId();

		signInLocally(session);

		assertThat(session.getId()).isNotEqualTo(before);
	}

	@Test
	void an_unknown_account_is_not_found() throws Exception {
		http.perform(get("/api/me").with(user(UUID.randomUUID().toString()))).andExpect(status().isNotFound());
	}

	@Test
	void answers_forbid_framing_and_sniffing() throws Exception {
		http.perform(get("/api/sign-in-options"))
				.andExpect(header().string("X-Content-Type-Options", "nosniff"))
				.andExpect(header().string("X-Frame-Options", "DENY"))
				.andExpect(header().exists("Content-Security-Policy"));
	}

	private MockHttpSession signInLocally(MockHttpSession session) throws Exception {
		http.perform(post("/api/sign-in/local").session(session).with(csrfCookie())).andExpect(status().isOk());
		return session;
	}

	private RequestPostProcessor csrfCookie() throws Exception {
		var token = http.perform(get("/api/sign-in-options")).andReturn().getResponse().getCookie("XSRF-TOKEN");
		return request -> {
			request.setCookies(token);
			request.addHeader("X-XSRF-TOKEN", token.getValue());
			return request;
		};
	}

	private static String nameOfPrincipal(MockHttpSession session) {
		var context = (SecurityContext) session.getAttribute("SPRING_SECURITY_CONTEXT");
		return context.getAuthentication().getName();
	}
}
