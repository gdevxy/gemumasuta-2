package ch.gdevxy.gemumasuta.identity.adapter.in.web;

import static ch.gdevxy.gemumasuta.identity.adapter.in.web.AssistantFlow.CLAUDE;
import static ch.gdevxy.gemumasuta.identity.adapter.in.web.AssistantFlow.clientOf;
import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.contains;
import static org.hamcrest.Matchers.containsString;
import static org.hamcrest.Matchers.startsWith;
import static org.mockito.Mockito.doReturn;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.cookie;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.redirectedUrl;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import ch.gdevxy.gemumasuta.identity.IdentityTest;
import ch.gdevxy.gemumasuta.identity.adapter.in.web.TimeForLimits.PassingTime;
import ch.gdevxy.gemumasuta.identity.application.Farewell;
import ch.gdevxy.gemumasuta.identity.application.SignIn;
import ch.gdevxy.gemumasuta.identity.application.WaysToSignIn;
import ch.gdevxy.gemumasuta.identity.domain.Account;
import ch.gdevxy.gemumasuta.identity.domain.ExternalIdentity;
import ch.gdevxy.gemumasuta.shared.GmId;
import jakarta.servlet.http.Cookie;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.util.Base64;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import java.util.stream.Stream;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.context.annotation.Import;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.context.SecurityContext;
import org.springframework.security.core.context.SecurityContextImpl;
import org.springframework.session.Session;
import org.springframework.session.SessionRepository;
import org.springframework.test.context.bean.override.mockito.MockitoSpyBean;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;
import org.springframework.test.web.servlet.request.RequestPostProcessor;

@IdentityTest
@Import(TimeForLimits.class)
class ConnectTest {

	private static final String EXPIRED = "/profile?connect=expired";
	private static final String FAILED = "/profile?connect=failed";
	private static final String SIGNED_OUT = "/sign-in?failed";
	private static final String CONTEXT = "SPRING_SECURITY_CONTEXT";
	/** What a page of ours sends. The one of Spring's test support would open a session for every visitor from then on. */
	private static final RequestPostProcessor CSRF = request -> {
		var cookies = Stream.concat(Stream.ofNullable(request.getCookies()).flatMap(Stream::of), Stream.of(new Cookie("XSRF-TOKEN", "token")));
		request.setCookies(cookies.toArray(Cookie[]::new));
		request.addHeader("X-XSRF-TOKEN", "token");
		return request;
	};

	@Autowired
	MockMvc http;
	@Autowired
	SignIn signIn;
	@Autowired
	WaysToSignIn ways;
	@Autowired
	Farewell farewell;
	@Autowired
	PassingTime time;
	@Autowired
	SessionRepository<? extends Session> sessions;
	@Autowired
	JdbcClient jdbc;
	@MockitoSpyBean
	SignInProviders providers;

	private PretendProvider github;
	private String subject;
	private GmId gm;
	private Cookie session;

	@BeforeEach
	void a_game_master_who_came_with_google() throws IOException {
		github = new PretendProvider();
		doReturn(github.insteadOf(providers.findByRegistrationId("github"))).when(providers).findByRegistrationId("github");
		subject = UUID.randomUUID().toString();
		github.knows("nova", user(subject));
		gm = account();
		session = signedInAs(gm);
		time.stop();
	}

	@AfterEach
	void go_on() {
		github.close();
		time.goOn();
	}

	@Test
	void after_connecting_both_ways_lead_to_the_same_account() throws Exception {
		comeBack(session, leave(session), "nova").andExpect(redirectedUrl("/profile?connected=github"));

		http.perform(get("/api/me/sign-ins").cookie(session)).andExpect(status().isOk())
				.andExpect(jsonPath("$[*].provider", contains("google", "github")))
				.andExpect(jsonPath("$[*].name", contains("Kestrel", "Nova")))
				.andExpect(jsonPath("$[*].email", contains("kestrel@example.org", "nova@example.org")))
				.andExpect(jsonPath("$[1].since").isString())
				.andExpect(jsonPath("$[1].subject").doesNotExist());
		assertThat(signedInWithGithub(null)).isEqualTo(gm);
		assertThat(whoIs(session)).contains(gm);
	}

	@Test
	void a_plain_link_connects_nothing() throws Exception {
		assertThat(signedInWithGithub(session)).isNotEqualTo(gm);

		assertThat(ways.of(gm)).hasSize(1);
	}

	@Test
	void a_plain_link_connects_nothing_even_when_an_attempt_was_noted() throws Exception {
		note(session, "github");

		assertThat(signedInWithGithub(session)).isNotEqualTo(gm);

		assertThat(ways.of(gm)).hasSize(1);
	}

	@Test
	void a_link_with_connect_but_without_the_post_connects_nothing() throws Exception {
		start(session, "github?connect").andExpect(redirectedUrl(EXPIRED));
		start(session, "github?connect=true").andExpect(redirectedUrl(EXPIRED));
		http.perform(get("/oauth2/authorization/github?connect")).andExpect(redirectedUrl(SIGNED_OUT)).andExpect(cookie().doesNotExist("SESSION"));

		assertThat(whoIs(session)).contains(gm);
	}

	@Test
	void noting_an_attempt_needs_the_csrf_token() throws Exception {
		http.perform(post("/api/me/sign-ins/github").cookie(session)).andExpect(status().isForbidden());

		start(session, "github?connect").andExpect(redirectedUrl(EXPIRED));
	}

	@Test
	void only_a_way_that_is_offered_can_be_noted() throws Exception {
		for (var unknown : List.of("local", "myspace")) {
			http.perform(post("/api/me/sign-ins/" + unknown).cookie(session).with(CSRF)).andExpect(status().isNotFound());
		}
		http.perform(post("/api/me/sign-ins/github").with(CSRF)).andExpect(status().isUnauthorized());
	}

	@Test
	void an_attempt_older_than_ten_minutes_opens_no_account() throws Exception {
		var state = leave(session);
		time.pass(Duration.ofMinutes(10));

		comeBack(session, state, "nova").andExpect(redirectedUrl(EXPIRED));

		assertNothingHappened();
	}

	@Test
	void an_attempt_that_waited_ten_minutes_does_not_even_begin() throws Exception {
		note(session, "github");
		time.pass(Duration.ofMinutes(10));

		start(session, "github?connect").andExpect(redirectedUrl(EXPIRED));
	}

	@Test
	void just_before_ten_minutes_is_in_time() throws Exception {
		var state = leave(session);
		time.pass(Duration.ofMinutes(10).minusMillis(1));

		comeBack(session, state, "nova").andExpect(redirectedUrl("/profile?connected=github"));
	}

	@Test
	void an_attempt_works_once() throws Exception {
		var state = leave(session);
		start(session, "github?connect").andExpect(redirectedUrl(EXPIRED));
		comeBack(session, state, "nova").andExpect(redirectedUrl("/profile?connected=github"));
		ways.remove(gm, "github");

		comeBack(session, state, "nova").andExpect(redirectedUrl(EXPIRED));

		assertNothingHappened();
	}

	@Test
	void an_attempt_for_one_does_not_count_for_another() throws Exception {
		note(session, "google");

		start(session, "github?connect").andExpect(redirectedUrl(EXPIRED));
	}

	@Test
	void whoever_changed_account_meanwhile_connects_nothing() throws Exception {
		var other = account();
		var state = leave(session);
		signInAs(other, session);

		comeBack(session, state, "nova").andExpect(redirectedUrl(FAILED));

		assertNothingHappened();
		assertThat(ways.of(other)).hasSize(1);
		assertThat(whoIs(session)).contains(other);
	}

	@Test
	void whoever_changed_account_before_leaving_connects_nothing() throws Exception {
		note(session, "github");
		signInAs(account(), session);

		start(session, "github?connect").andExpect(redirectedUrl(EXPIRED));
	}

	@Test
	void whoever_is_signed_out_meanwhile_ends_on_the_sign_in_page_and_opens_no_account() throws Exception {
		var state = leave(session);
		forgetWhoItIs(session);

		comeBack(session, state, "nova").andExpect(redirectedUrl(SIGNED_OUT));

		assertNothingHappened();
		assertThat(whoIs(session)).isEmpty();
	}

	@Test
	void whoever_deletes_the_account_meanwhile_leaves_nothing() throws Exception {
		var state = leave(session);
		github.beforeAnswering(() -> farewell.close(gm));

		comeBack(session, state, "nova").andExpect(redirectedUrl(SIGNED_OUT));

		assertThat(accountOf(subject)).isEmpty();
		http.perform(get("/api/me").cookie(session)).andExpect(status().isUnauthorized());
		assertThat(jdbc.sql("SELECT count(*) FROM identity.web_session WHERE principal_name = :gm").param("gm", gm.value().toString()).query(Integer.class).single()).isZero();
	}

	@Test
	void a_return_address_from_another_browser_connects_nothing() throws Exception {
		var attacker = signedInAs(account());
		var state = leave(attacker);

		comeBack(session, state, "nova").andExpect(redirectedUrl(EXPIRED));
		http.perform(callback(state).param("code", "nova")).andExpect(redirectedUrl(SIGNED_OUT)).andExpect(cookie().doesNotExist("SESSION"));

		assertNothingHappened();
		assertThat(whoIs(session)).contains(gm);
	}

	@Test
	void a_foreign_return_address_does_not_disturb_an_attempt_that_is_under_way() throws Exception {
		var attacker = signedInAs(account());
		github.knows("eve", user(UUID.randomUUID().toString()));
		var foreign = leave(attacker);
		var state = leave(session);

		comeBack(session, foreign, "eve").andExpect(redirectedUrl(EXPIRED));

		comeBack(session, state, "nova").andExpect(redirectedUrl("/profile?connected=github"));
		assertThat(accountOf(subject)).contains(gm);
	}

	@Test
	void cancelling_keeps_the_game_master_signed_in() throws Exception {
		var state = leave(session);

		http.perform(callback(state).param("error", "access_denied").cookie(session)).andExpect(redirectedUrl(FAILED));

		assertNothingHappened();
		http.perform(get("/api/me").cookie(session)).andExpect(status().isOk()).andExpect(jsonPath("$.name").value("Kestrel"));
	}

	@Test
	void a_provider_that_refuses_the_code_changes_nothing() throws Exception {
		comeBack(session, leave(session), "unknown").andExpect(redirectedUrl(FAILED));

		assertNothingHappened();
		assertThat(whoIs(session)).contains(gm);
	}

	@Test
	void cancelling_an_ordinary_sign_in_ends_on_the_sign_in_page() throws Exception {
		var begun = http.perform(get("/oauth2/authorization/github")).andReturn().getResponse();
		var state = AssistantFlow.parameter(begun.getRedirectedUrl(), "state");

		http.perform(callback(state).param("error", "access_denied").cookie(begun.getCookie("SESSION"))).andExpect(redirectedUrl(SIGNED_OUT));
	}

	@Test
	void a_sign_in_with_an_account_of_its_own_stays_there() throws Exception {
		var other = signedInWithGithub(null);

		comeBack(session, leave(session), "nova").andExpect(redirectedUrl("/profile?connect=taken&with=github"));

		assertThat(accountOf(subject)).contains(other);
		assertThat(whoIs(session)).contains(gm);
	}

	@Test
	void a_second_one_of_the_same_kind_is_not_connected() throws Exception {
		comeBack(session, leave(session), "nova").andExpect(redirectedUrl("/profile?connected=github"));
		var another = UUID.randomUUID().toString();
		github.knows("other nova", user(another));

		comeBack(session, leave(session), "other nova").andExpect(redirectedUrl(FAILED));
		comeBack(session, leave(session), "nova").andExpect(redirectedUrl("/profile?connected=github"));

		assertThat(accountOf(another)).isEmpty();
	}

	@Test
	void connecting_keeps_the_question_of_an_assistant_apart() throws Exception {
		var asked = http.perform(AssistantFlow.question(clientOf(CLAUDE), CLAUDE)).andReturn();
		session = asked.getResponse().getCookie("SESSION");
		signInAs(gm, session);

		comeBack(session, leave(session), "nova").andExpect(redirectedUrl("/profile?connected=github"));

		http.perform(get("/oauth2/continue").cookie(session))
				.andExpect(redirectedUrl(asked.getRequest().getRequestURI() + "?" + asked.getRequest().getQueryString()));
	}

	@Test
	void whoever_changes_account_in_the_same_browser_takes_nothing_of_the_first_along() throws Exception {
		signedInWithGithub(session);
		note(session, "google");
		assertThat(attributesNaming(whoIs(session).orElseThrow())).isPositive();
		var first = whoIs(session).orElseThrow();
		github.knows("somebody", user(UUID.randomUUID().toString()));

		session = signedIn(comeBack(session, stateOf(start(session, "github")), "somebody"));

		assertThat(whoIs(session)).isPresent().get().isNotEqualTo(first);
		assertThat(attributesNaming(first)).isZero();
	}

	@Test
	void a_way_is_removed_and_the_last_one_stays() throws Exception {
		comeBack(session, leave(session), "nova");

		http.perform(delete("/api/me/sign-ins/google").cookie(session)).andExpect(status().isForbidden());
		http.perform(delete("/api/me/sign-ins/google").cookie(session).with(CSRF)).andExpect(status().isNoContent());
		http.perform(delete("/api/me/sign-ins/google").cookie(session).with(CSRF)).andExpect(status().isNoContent());
		http.perform(delete("/api/me/sign-ins/github").cookie(session).with(CSRF)).andExpect(status().isUnprocessableContent())
				.andExpect(jsonPath("$.detail").value(startsWith("This is your only way to sign in.")));

		http.perform(get("/api/me").cookie(session)).andExpect(status().isOk()).andExpect(jsonPath("$.name").value("Nova"));
		http.perform(get("/api/me/sign-ins").cookie(session)).andExpect(jsonPath("$[*].provider", contains("github")));
	}

	@Test
	void the_local_way_is_not_shown_and_not_removed() throws Exception {
		var local = http.perform(post("/api/sign-in/local").with(CSRF)).andReturn().getResponse().getCookie("SESSION");

		http.perform(get("/api/me/sign-ins").cookie(local)).andExpect(status().isOk()).andExpect(jsonPath("$").isEmpty());
		http.perform(delete("/api/me/sign-ins/local").cookie(local).with(CSRF)).andExpect(status().isNotFound());
	}

	@ParameterizedTest
	@ValueSource(strings = {"myspace", "myspace?connect"})
	void an_unknown_provider_leads_to_the_sign_in_page(String address) throws Exception {
		http.perform(get("/oauth2/authorization/" + address)).andExpect(redirectedUrl(SIGNED_OUT));
	}

	private void note(Cookie browser, String provider) throws Exception {
		http.perform(post("/api/me/sign-ins/" + provider).cookie(browser).with(CSRF)).andExpect(status().isNoContent());
	}

	private ResultActions start(Cookie browser, String address) throws Exception {
		return http.perform(get("/oauth2/authorization/" + address).cookie(browser));
	}

	private static String stateOf(ResultActions start) throws Exception {
		var location = start.andExpect(header().string("Location", containsString("https://github.com/"))).andReturn().getResponse().getRedirectedUrl();
		return AssistantFlow.parameter(location, "state");
	}

	/** @return the state the provider sends back */
	private String leave(Cookie browser) throws Exception {
		note(browser, "github");
		return stateOf(start(browser, "github?connect"));
	}

	private static MockHttpServletRequestBuilder callback(String state) {
		return get("/gemumasuta/login/oauth2/code/github").param("state", state);
	}

	private ResultActions comeBack(Cookie browser, String state, String code) throws Exception {
		return http.perform(callback(state).param("code", code).cookie(browser));
	}

	/** @param browser null for a new one */
	private GmId signedInWithGithub(Cookie browser) throws Exception {
		var begun = http.perform(browser == null ? get("/oauth2/authorization/github") : get("/oauth2/authorization/github").cookie(browser));
		var visitor = browser == null ? begun.andReturn().getResponse().getCookie("SESSION") : browser;
		var after = signedIn(comeBack(visitor, stateOf(begun), "nova"));
		if (browser != null) {
			session = after;
		}
		return whoIs(after).orElseThrow();
	}

	private static Cookie signedIn(ResultActions cameBack) throws Exception {
		return cameBack.andExpect(redirectedUrl("/")).andReturn().getResponse().getCookie("SESSION");
	}

	private void assertNothingHappened() {
		assertThat(accountOf(subject)).isEmpty();
		assertThat(ways.of(gm)).hasSize(1);
	}

	private Optional<GmId> accountOf(String githubSubject) {
		return jdbc.sql("SELECT account_id FROM identity.external_identity WHERE provider = 'github' AND subject = :subject").param("subject", githubSubject)
				.query(UUID.class).optional().map(GmId::new);
	}

	private GmId account() {
		return signIn.with(new ExternalIdentity("google", UUID.randomUUID().toString()), new Account.Profile("Kestrel", "kestrel@example.org")).id();
	}

	private static String user(String id) {
		return "{\"id\": \"%s\", \"login\": \"nova\", \"name\": \"Nova\", \"email\": \"nova@example.org\"}".formatted(id);
	}

	private int attributesNaming(GmId who) {
		return jdbc.sql("SELECT count(*) FROM identity.web_session_attributes a JOIN identity.web_session s ON s.primary_id = a.session_primary_id WHERE s.session_id = :id "
						+ "AND position(convert_to(:gm, 'UTF8') IN a.attribute_bytes) > 0")
				.param("id", idOf(session)).param("gm", who.value().toString()).query(Integer.class).single();
	}

	private Cookie signedInAs(GmId who) {
		return cookieOf(signedInAs(sessions, who));
	}

	private static <S extends Session> String signedInAs(SessionRepository<S> sessions, GmId who) {
		var session = sessions.createSession();
		session.setAttribute(CONTEXT, contextOf(who));
		sessions.save(session);
		return session.getId();
	}

	private void signInAs(GmId who, Cookie browser) {
		change(sessions, idOf(browser), contextOf(who));
	}

	private void forgetWhoItIs(Cookie browser) {
		change(sessions, idOf(browser), null);
	}

	private static <S extends Session> void change(SessionRepository<S> sessions, String id, SecurityContext context) {
		var session = sessions.findById(id);
		session.setAttribute(CONTEXT, context);
		sessions.save(session);
	}

	private Optional<GmId> whoIs(Cookie browser) {
		return Optional.ofNullable(sessions.findById(idOf(browser)))
				.map(found -> found.<SecurityContext>getAttribute(CONTEXT))
				.map(context -> new GmId(UUID.fromString(context.getAuthentication().getName())));
	}

	private static SecurityContext contextOf(GmId who) {
		return new SecurityContextImpl(UsernamePasswordAuthenticationToken.authenticated(who.value().toString(), null, List.of()));
	}

	private static Cookie cookieOf(String sessionId) {
		return new Cookie("SESSION", Base64.getEncoder().encodeToString(sessionId.getBytes(StandardCharsets.UTF_8)));
	}

	private static String idOf(Cookie browser) {
		return new String(Base64.getDecoder().decode(browser.getValue()), StandardCharsets.UTF_8);
	}
}
