package ch.gdevxy.gemumasuta.identity.adapter.in.web;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.contains;
import static org.hamcrest.Matchers.nullValue;
import static org.hamcrest.Matchers.startsWith;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.cookie;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import ch.gdevxy.gemumasuta.identity.IdentityTest;
import ch.gdevxy.gemumasuta.identity.application.SignIn;
import ch.gdevxy.gemumasuta.identity.domain.Connections;
import jakarta.servlet.http.Cookie;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.util.Base64;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Stream;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.security.core.context.SecurityContext;
import org.springframework.session.FindByIndexNameSessionRepository;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;
import org.springframework.test.web.servlet.request.RequestPostProcessor;

@IdentityTest
class SessionTest {

	private static final String SESSION = "SESSION";

	@Autowired
	MockMvc http;
	@Autowired
	FindByIndexNameSessionRepository<?> sessions;
	@Autowired
	SignIn signIn;
	@Autowired
	Connections connections;
	@Autowired
	JdbcClient jdbc;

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
		var session = signInLocally();
		var again = signInLocally();

		assertThat(nameOfPrincipal(session)).isEqualTo(nameOfPrincipal(again));
		http.perform(get("/api/me").cookie(session))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.name").value("Local game master"))
				.andExpect(jsonPath("$.email").isEmpty());

		http.perform(post("/api/sign-out").with(csrfCookie(session))).andExpect(status().isNoContent());
		http.perform(get("/api/me").cookie(session)).andExpect(status().isUnauthorized());
	}

	@Test
	void signing_in_changes_the_session_id_and_lets_it_last() throws Exception {
		var visitor = http.perform(get("/oauth2/authorization/github")).andReturn().getResponse().getCookie(SESSION);
		assertThat(sessions.findById(idOf(visitor)).getMaxInactiveInterval()).isEqualTo(Duration.ofMinutes(30));

		var signedIn = http.perform(post("/api/sign-in/local").with(csrfCookie(visitor))).andExpect(status().isOk()).andReturn().getResponse().getCookie(SESSION);

		assertThat(idOf(signedIn)).isNotEqualTo(idOf(visitor));
		assertThat(sessions.findById(idOf(visitor))).isNull();
		assertThat(sessions.findById(idOf(signedIn)).getMaxInactiveInterval()).isEqualTo(Duration.ofDays(30));
	}

	@Test
	void opening_the_application_renews_the_cookie() throws Exception {
		var session = signInLocally();

		http.perform(get("/api/me").cookie(session))
				.andExpect(cookie().value(SESSION, session.getValue()));
	}

	@Test
	void whoever_is_not_invited_any_more_is_signed_out_when_the_application_starts() throws Exception {
		var session = signInLocally();
		withdrawnInvitations("*").run(null);
		http.perform(get("/api/me").cookie(session)).andExpect(status().isOk());

		withdrawnInvitations("somebody.else@example.org").run(null);

		http.perform(get("/api/me").cookie(session)).andExpect(status().isUnauthorized());
	}

	@Test
	void a_session_this_version_cannot_read_counts_as_signed_out() throws Exception {
		var session = signInLocally();
		jdbc.sql("UPDATE identity.web_session_attributes SET attribute_bytes = 'old'::bytea").update();

		http.perform(get("/api/me").cookie(session)).andExpect(status().isUnauthorized());
	}

	@Test
	void a_chosen_name_and_vignette_survive_the_next_sign_in() throws Exception {
		var session = signInLocally();
		changeLook(session, "{\"name\": \" Vader \", \"vignette\": \"TAVERN\"}").andExpect(status().isOk()).andExpect(jsonPath("$.name").value("Vader"));

		http.perform(get("/api/me").cookie(signInLocally()))
				.andExpect(jsonPath("$.name").value("Vader"))
				.andExpect(jsonPath("$.vignette").value("TAVERN"));

		changeLook(session, "{\"name\": \"\", \"vignette\": null}")
				.andExpect(jsonPath("$.name").value("Local game master"))
				.andExpect(jsonPath("$.vignette").isEmpty());
	}

	@Test
	void a_look_that_is_not_possible_is_refused() throws Exception {
		var session = signInLocally();

		changeLook(session, "{\"name\": \"%s\"}".formatted("x".repeat(61))).andExpect(status().isUnprocessableContent());
		changeLook(session, "{\"name\": \"Vader\", \"vignette\": \"DEATH_STAR\"}").andExpect(status().isBadRequest());
	}

	@Test
	void the_usual_language_is_kept_by_whoever_does_not_mention_it() throws Exception {
		var session = signInLocally();
		jdbc.sql("UPDATE identity.account SET language = NULL").update();
		http.perform(get("/api/me").cookie(session)).andExpect(jsonPath("$.language").value(nullValue()));

		changeLook(session, "{\"name\": \"\", \"language\": \"fr\"}").andExpect(status().isOk()).andExpect(jsonPath("$.language").value("fr"));

		changeLook(session, "{\"name\": \"Vader\"}").andExpect(jsonPath("$.language").value("fr"));
		changeLook(session, "{\"name\": \"\", \"language\": null}").andExpect(jsonPath("$.language").value("fr"));
		http.perform(get("/api/me").cookie(signInLocally())).andExpect(jsonPath("$.language").value("fr"));
	}

	@Test
	void an_unknown_language_is_refused_with_the_choices() throws Exception {
		changeLook(signInLocally(), "{\"name\": \"\", \"language\": \"tlh\"}").andExpect(status().isUnprocessableContent())
				.andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_PROBLEM_JSON))
				.andExpect(jsonPath("$.detail").value(startsWith("There is no language \"tlh\" to play in. Choose one of: en (English)")));
	}

	private ResultActions changeLook(Cookie session, String look) throws Exception {
		return http.perform(put("/api/me").with(csrfCookie(session)).contentType(MediaType.APPLICATION_JSON).content(look));
	}

	@Test
	void a_session_without_an_account_is_signed_out() throws Exception {
		var session = signInLocally();
		jdbc.sql("DELETE FROM identity.account WHERE id = :id").param("id", UUID.fromString(nameOfPrincipal(session))).update();

		http.perform(get("/api/me").cookie(session))
				.andExpect(status().isUnauthorized())
				.andExpect(jsonPath("$.detail").value("Please sign in."))
				.andExpect(cookie().maxAge(SESSION, 0));

		assertThat(sessions.findById(idOf(session))).isNull();
	}

	@Test
	void answers_forbid_framing_and_sniffing() throws Exception {
		http.perform(get("/api/sign-in-options"))
				.andExpect(header().string("X-Content-Type-Options", "nosniff"))
				.andExpect(header().string("X-Frame-Options", "DENY"))
				.andExpect(header().exists("Content-Security-Policy"));
	}

	private WithdrawnInvitations withdrawnInvitations(String invited) {
		var nobody = new IdentitySettings.Client("", "");
		return new WithdrawnInvitations(signIn, new GuestList(new IdentitySettings(nobody, nobody, "", Set.of(invited))), sessions, connections);
	}

	private Cookie signInLocally() throws Exception {
		return http.perform(post("/api/sign-in/local").with(csrfCookie())).andExpect(status().isOk()).andReturn().getResponse().getCookie(SESSION);
	}

	private RequestPostProcessor csrfCookie(Cookie... others) throws Exception {
		var token = http.perform(get("/api/sign-in-options")).andReturn().getResponse().getCookie("XSRF-TOKEN");
		return request -> {
			request.setCookies(Stream.concat(Stream.of(token), Stream.of(others)).toArray(Cookie[]::new));
			request.addHeader("X-XSRF-TOKEN", token.getValue());
			return request;
		};
	}

	private String nameOfPrincipal(Cookie session) {
		SecurityContext context = sessions.findById(idOf(session)).getAttribute("SPRING_SECURITY_CONTEXT");
		return context.getAuthentication().getName();
	}

	private static String idOf(Cookie session) {
		return new String(Base64.getDecoder().decode(session.getValue()), StandardCharsets.UTF_8);
	}
}
