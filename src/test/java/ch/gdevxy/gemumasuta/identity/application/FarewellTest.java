package ch.gdevxy.gemumasuta.identity.application;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.cookie;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import ch.gdevxy.gemumasuta.identity.IdentityTest;
import ch.gdevxy.gemumasuta.identity.adapter.in.web.AssistantFlow;
import ch.gdevxy.gemumasuta.identity.domain.Account;
import ch.gdevxy.gemumasuta.identity.domain.Connections;
import ch.gdevxy.gemumasuta.identity.domain.ExternalIdentity;
import ch.gdevxy.gemumasuta.shared.AccountRemoved;
import ch.gdevxy.gemumasuta.shared.GmId;
import jakarta.servlet.http.Cookie;
import java.time.Duration;
import java.time.Instant;
import java.util.List;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.modulith.test.AssertablePublishedEvents;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.context.SecurityContextImpl;
import org.springframework.session.Session;
import org.springframework.session.SessionRepository;
import org.springframework.test.web.servlet.MockMvc;

@IdentityTest
class FarewellTest {

	private static final Duration AN_HOUR = Duration.ofMinutes(61);

	@Autowired
	MockMvc http;
	@Autowired
	Farewell farewell;
	@Autowired
	SignIn signIn;
	@Autowired
	SessionRepository<? extends Session> sessions;
	@Autowired
	Connections connections;
	@Autowired
	JdbcClient jdbc;

	@Test
	void deleting_an_account_signs_out_every_device(AssertablePublishedEvents events) throws Exception {
		var phone = signInLocally();
		var laptop = signInLocally();
		var gm = localGm();
		var other = account();
		signedIn(sessions, other);

		http.perform(delete("/api/me").with(csrf()).cookie(phone)).andExpect(status().isNoContent()).andExpect(cookie().maxAge("SESSION", 0));

		http.perform(get("/api/me").cookie(phone)).andExpect(status().isUnauthorized());
		http.perform(get("/api/me").cookie(laptop)).andExpect(status().isUnauthorized());
		assertThat(sessionsOf(gm)).isZero();
		assertThat(sessionsOf(other)).isOne();
		assertThat(announced(events, gm)).hasSize(1);
	}

	@Test
	void an_assistant_of_a_deleted_account_is_refused() throws Exception {
		var gm = account();
		var other = account();
		var assistant = new AssistantFlow(http);
		var tokens = assistant.connect(AssistantFlow.CLAUDE, gm);
		var others = assistant.connect(AssistantFlow.CLAUDE, other);

		farewell.close(gm);

		assertThat(connections.using(tokens.access())).isEmpty();
		assertThat(connections.of(gm)).isEmpty();
		assertThat(connections.using(others.access())).isPresent();
		var claude = AssistantFlow.clientOf(AssistantFlow.CLAUDE);
		http.perform(post("/mcp").header("Authorization", "Bearer " + tokens.access())).andExpect(status().isUnauthorized());
		assertThat(assistant.renew(claude, tokens.refresh()).getStatus()).isEqualTo(400);
		assertThat(assistant.renew(claude, others.refresh()).getStatus()).isEqualTo(200);
	}

	@Test
	void deleting_needs_the_csrf_token() throws Exception {
		var session = signInLocally();

		http.perform(delete("/api/me").cookie(session)).andExpect(status().isForbidden());

		http.perform(get("/api/me").cookie(session)).andExpect(status().isOk());
	}

	@Test
	void signing_in_again_opens_a_new_empty_account() throws Exception {
		var session = signInLocally();
		var before = localGm();
		jdbc.sql("UPDATE identity.account SET chosen_name = 'Vader' WHERE id = :id").param("id", before.value()).update();
		http.perform(delete("/api/me").with(csrf()).cookie(session)).andExpect(status().isNoContent());

		http.perform(get("/api/me").cookie(signInLocally())).andExpect(status().isOk()).andExpect(jsonPath("$.name").value("Local game master"));

		assertThat(localGm()).isNotEqualTo(before);
	}

	@Test
	void deleting_twice_ends_signed_out() throws Exception {
		var session = signInLocally();

		http.perform(delete("/api/me").with(csrf()).cookie(session)).andExpect(status().isNoContent());

		http.perform(delete("/api/me").with(csrf()).cookie(session)).andExpect(status().isUnauthorized());
	}

	@Test
	void two_requests_that_delete_at_the_same_time_both_succeed_and_it_is_announced_once(AssertablePublishedEvents events) {
		var gm = account();

		farewell.close(gm);
		farewell.close(gm);

		assertThat(announced(events, gm)).hasSize(1);
	}

	@Test
	void a_removed_account_is_announced_once_more_after_an_hour_and_then_forgotten(AssertablePublishedEvents events) {
		var gm = account();
		farewell.close(gm);

		farewell.sweep(Instant.now());
		assertThat(announced(events, gm)).hasSize(1);
		assertThat(isRemembered(gm)).isTrue();

		farewell.sweep(Instant.now().plus(AN_HOUR));
		assertThat(announced(events, gm)).hasSize(2);
		assertThat(isRemembered(gm)).isFalse();

		farewell.sweep(Instant.now().plus(AN_HOUR));
		assertThat(announced(events, gm)).hasSize(2);
	}

	@Test
	void whoever_was_just_signing_in_is_signed_out_by_the_sweep_and_what_they_did_goes_with_the_next_one(AssertablePublishedEvents events) {
		var gm = account();
		farewell.close(gm);
		signedIn(sessions, gm);

		farewell.sweep(Instant.now().plus(AN_HOUR));
		assertThat(sessionsOf(gm)).isZero();
		assertThat(isRemembered(gm)).isTrue();

		farewell.sweep(Instant.now().plus(AN_HOUR.multipliedBy(2)));
		assertThat(isRemembered(gm)).isFalse();
		assertThat(announced(events, gm)).hasSize(3);
	}

	private static Iterable<AccountRemoved> announced(AssertablePublishedEvents events, GmId gm) {
		return events.ofType(AccountRemoved.class).matching(removed -> removed.gm().equals(gm));
	}

	private static <S extends Session> void signedIn(SessionRepository<S> sessions, GmId gm) {
		var session = sessions.createSession();
		session.setAttribute("SPRING_SECURITY_CONTEXT", new SecurityContextImpl(UsernamePasswordAuthenticationToken.authenticated(gm.value().toString(), null, List.of())));
		sessions.save(session);
	}

	private Cookie signInLocally() throws Exception {
		return http.perform(post("/api/sign-in/local").with(csrf())).andExpect(status().isOk()).andReturn().getResponse().getCookie("SESSION");
	}

	private GmId localGm() {
		return new GmId(jdbc.sql("SELECT account_id FROM identity.external_identity WHERE provider = 'local'").query(UUID.class).single());
	}

	private GmId account() {
		return signIn.with(new ExternalIdentity("test", UUID.randomUUID().toString()), new Account.Profile("Nova", null)).id();
	}

	private int sessionsOf(GmId gm) {
		return jdbc.sql("SELECT count(*) FROM identity.web_session WHERE principal_name = :gm").param("gm", gm.value().toString()).query(Integer.class).single();
	}

	private boolean isRemembered(GmId gm) {
		return jdbc.sql("SELECT EXISTS (SELECT 1 FROM identity.removed_account WHERE id = :gm)").param("gm", gm.value()).query(Boolean.class).single();
	}
}
