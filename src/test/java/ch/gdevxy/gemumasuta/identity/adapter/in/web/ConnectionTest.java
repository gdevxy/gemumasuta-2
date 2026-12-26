package ch.gdevxy.gemumasuta.identity.adapter.in.web;

import static ch.gdevxy.gemumasuta.identity.adapter.in.web.AssistantFlow.CLAUDE;
import static ch.gdevxy.gemumasuta.identity.adapter.in.web.AssistantFlow.registration;
import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.hasSize;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.doReturn;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.user;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import ch.gdevxy.gemumasuta.identity.IdentityTest;
import ch.gdevxy.gemumasuta.identity.application.SignIn;
import ch.gdevxy.gemumasuta.identity.domain.Account;
import ch.gdevxy.gemumasuta.identity.domain.Connections;
import ch.gdevxy.gemumasuta.identity.domain.ExternalIdentity;
import ch.gdevxy.gemumasuta.shared.GmId;
import com.jayway.jsonpath.JsonPath;
import java.net.URI;
import java.time.Duration;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.mock.web.MockHttpServletResponse;
import org.springframework.session.FindByIndexNameSessionRepository;
import org.springframework.test.context.bean.override.mockito.MockitoSpyBean;
import org.springframework.test.web.servlet.MockMvc;

@IdentityTest
@Import(TimeForLimits.class)
class ConnectionTest {

	private static final String BODY = "{\"redirect_uris\": [\"http://localhost/cb\"]}";

	@Autowired
	MockMvc http;
	@Autowired
	SignIn signIn;
	@Autowired
	Connections connections;
	@Autowired
	JdbcClient jdbc;
	@Autowired
	FindByIndexNameSessionRepository<?> sessions;
	@Autowired
	TimeForLimits.PassingTime time;
	@MockitoSpyBean
	GuestList guests;

	private AssistantFlow assistant;
	private GmId gm;
	private GmId other;

	@BeforeEach
	void signUp() {
		assistant = new AssistantFlow(http);
		gm = account("Nova", "nova@example.org");
		other = account("Kestrel", "kestrel@example.org");
	}

	@Test
	void a_game_master_sees_only_their_own_connections() throws Exception {
		assistant.connect(CLAUDE, gm);
		assistant.connect(CLAUDE, other);
		assistant.askFor(assistant.register(CLAUDE), CLAUDE, gm);

		http.perform(get("/api/connections").with(user(gm.value().toString())))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$", hasSize(1)))
				.andExpect(jsonPath("$[0].id").value(connections.of(gm).getFirst().id().toString()))
				.andExpect(jsonPath("$[0].assistant").value("Claude"))
				.andExpect(jsonPath("$[0].host").value("claude.ai"))
				.andExpect(jsonPath("$[0].since").isString())
				.andExpect(jsonPath("$[0].lastUsed").isString())
				.andExpect(jsonPath("$[0].gm").doesNotExist());
	}

	@Test
	void the_newest_connection_comes_first() throws Exception {
		assistant.connect(CLAUDE, gm);
		var older = connections.of(gm).getFirst().id();
		assistant.connect("http://localhost:3118/callback", gm);

		assertThat(connections.of(gm)).hasSize(2).last().extracting("id").isEqualTo(older);
	}

	@Test
	void a_removed_connection_stops_working_at_once() throws Exception {
		var clientId = assistant.register(CLAUDE);
		var tokens = assistant.allow(clientId, assistant.askFor(clientId, CLAUDE, gm), gm);

		http.perform(delete("/api/connections/{id}", connections.of(gm).getFirst().id()).with(user(gm.value().toString())).with(csrf()))
				.andExpect(status().isNoContent());

		assertThat(connections.using(tokens.access())).isEmpty();
		assertInvalidGrant(assistant.renew(clientId, tokens.refresh()));
	}

	@Test
	void removing_somebody_elses_connection_is_not_found() throws Exception {
		var tokens = assistant.connect(CLAUDE, other);

		http.perform(delete("/api/connections/{id}", connections.of(other).getFirst().id()).with(user(gm.value().toString())).with(csrf()))
				.andExpect(status().isNotFound());

		assertThat(connections.using(tokens.access())).isPresent();
	}

	@Test
	void signing_out_keeps_the_connection() throws Exception {
		var tokens = assistant.connect(CLAUDE, gm);

		http.perform(post("/api/sign-out").with(user(gm.value().toString())).with(csrf())).andExpect(status().isNoContent());

		assertThat(connections.using(tokens.access())).isPresent();
	}

	@Test
	void whoever_is_not_invited_any_more_loses_their_connections_when_the_application_starts() throws Exception {
		var withdrawn = assistant.connect(CLAUDE, gm);
		var kept = assistant.connect(CLAUDE, other);
		doReturn(false).when(guests).invites("nova@example.org");

		new WithdrawnInvitations(signIn, guests, sessions, connections).run(null);

		assertThat(connections.using(withdrawn.access())).isEmpty();
		assertThat(connections.of(gm)).isEmpty();
		assertThat(connections.using(kept.access())).isPresent();
	}

	@Test
	void whoever_is_not_invited_any_more_cannot_renew() throws Exception {
		var clientId = assistant.register(CLAUDE);
		var tokens = assistant.allow(clientId, assistant.askFor(clientId, CLAUDE, gm), gm);
		doReturn(false).when(guests).invites(any());

		assertInvalidGrant(assistant.renew(clientId, tokens.refresh()));

		assertThat(connections.using(tokens.access())).isEmpty();
		assertThat(connections.of(gm)).isEmpty();
	}

	@Test
	void a_connection_unused_for_30_days_ends() throws Exception {
		var clientId = assistant.register(CLAUDE);
		var tokens = assistant.allow(clientId, assistant.askFor(clientId, CLAUDE, gm), gm);
		assistant.connect(CLAUDE, other);
		assertThat(jdbc.sql("SELECT refresh_expires_at > now() + INTERVAL '29 days 23 hours' FROM identity.connection WHERE account_id = :gm")
				.param("gm", gm.value()).query(Boolean.class).single()).isTrue();
		jdbc.sql("UPDATE identity.connection SET refresh_expires_at = now() - INTERVAL '1 second' WHERE account_id = :gm").param("gm", gm.value()).update();
		assertInvalidGrant(assistant.renew(clientId, tokens.refresh()));
		assertThat(connections.of(gm)).isEmpty();

		connections.cleanUp();

		assertThat(rows("connection WHERE account_id", gm.value())).isZero();
		assertThat(connections.of(other)).hasSize(1);
	}

	@Test
	void access_ends_after_an_hour() throws Exception {
		var tokens = assistant.connect(CLAUDE, gm);
		jdbc.sql("UPDATE identity.connection SET access_expires_at = now() - INTERVAL '1 second' WHERE account_id = :gm").param("gm", gm.value()).update();

		assertThat(connections.using(tokens.access())).isEmpty();
		assertThat(connections.of(gm)).hasSize(1);
	}

	@Test
	void the_last_use_is_noted_at_most_once_a_minute() throws Exception {
		var tokens = assistant.connect(CLAUDE, gm);
		var connected = connections.of(gm).getFirst().lastUsed();
		assertThat(connections.using(tokens.access()).orElseThrow().lastUsed()).isEqualTo(connected);
		jdbc.sql("UPDATE identity.connection SET last_used_at = now() - INTERVAL '2 minutes' WHERE account_id = :gm").param("gm", gm.value()).update();

		assertThat(connections.using(tokens.access()).orElseThrow().lastUsed()).isAfterOrEqualTo(connected);
	}

	@Test
	void a_registration_that_led_nowhere_is_removed_after_a_day() throws Exception {
		var unused = assistant.register(CLAUDE);
		var unanswered = assistant.register(CLAUDE);
		assistant.askFor(unanswered, CLAUDE, gm);
		var connected = assistant.register(CLAUDE);
		var tokens = assistant.allow(connected, assistant.askFor(connected, CLAUDE, gm), gm);
		jdbc.sql("UPDATE identity.assistant_registration SET created_at = now() - INTERVAL '25 hours'").update();
		jdbc.sql("UPDATE identity.connection SET created_at = now() - INTERVAL '25 hours'").update();
		var fresh = assistant.register(CLAUDE);

		connections.cleanUp();

		assertThat(rows("assistant_registration WHERE client_id", unused)).isZero();
		assertThat(rows("assistant_registration WHERE client_id", unanswered)).isZero();
		assertThat(rows("assistant_registration WHERE client_id", connected)).isOne();
		assertThat(rows("assistant_registration WHERE client_id", fresh)).isOne();
		assertThat(connections.using(tokens.access())).isPresent();
	}

	@Test
	void an_assistant_that_was_removed_can_ask_again_with_its_old_registration() throws Exception {
		var removed = assistant.register(CLAUDE);
		assistant.allow(removed, assistant.askFor(removed, CLAUDE, gm), gm);
		connections.end(gm, connections.of(gm).getFirst().id());
		var expired = assistant.register(CLAUDE);
		assistant.allow(expired, assistant.askFor(expired, CLAUDE, gm), gm);
		jdbc.sql("UPDATE identity.connection SET refresh_expires_at = now() - INTERVAL '1 second' WHERE account_id = :gm").param("gm", gm.value()).update();
		var withdrawn = assistant.register(CLAUDE);
		assistant.allow(withdrawn, assistant.askFor(withdrawn, CLAUDE, other), other);
		connections.endAll(other);
		jdbc.sql("UPDATE identity.assistant_registration SET created_at = now() - INTERVAL '1 year'").update();

		connections.cleanUp();

		assertThat(connections.of(gm)).isEmpty();
		for (var known : new String[] {removed, expired, withdrawn}) {
			var tokens = assistant.allow(known, assistant.askFor(known, CLAUDE, gm), gm);
			assertThat(connections.using(tokens.access())).isPresent();
		}
	}

	@Test
	void a_spent_token_is_remembered_only_until_it_would_have_expired() throws Exception {
		var clientId = assistant.register(CLAUDE);
		var first = assistant.allow(clientId, assistant.askFor(clientId, CLAUDE, gm), gm);
		var connection = connections.of(gm).getFirst().id();
		jdbc.sql("UPDATE identity.connection SET refresh_expires_at = now() + INTERVAL '1 day' WHERE id = :id").param("id", connection).update();
		var second = AssistantFlow.tokens(assistant.renew(clientId, first.refresh()));
		assertThat(jdbc.sql("SELECT expires_at BETWEEN now() + INTERVAL '23 hours' AND now() + INTERVAL '1 day' FROM identity.spent_refresh_token WHERE connection_id = :id")
				.param("id", connection).query(Boolean.class).single()).isTrue();

		connections.cleanUp();
		assertThat(rows("spent_refresh_token WHERE connection_id", connection)).isOne();

		jdbc.sql("UPDATE identity.spent_refresh_token SET expires_at = now() - INTERVAL '1 second' WHERE connection_id = :id").param("id", connection).update();
		connections.cleanUp();
		assertThat(rows("spent_refresh_token WHERE connection_id", connection)).isZero();
		assertThat(connections.using(second.access())).isPresent();
	}

	@Test
	void too_many_registrations_are_refused_for_a_while() throws Exception {
		time.stop();
		try {
			for (int i = 0; i < 20; i++) {
				http.perform(registration(BODY)).andExpect(status().isCreated());
			}

			http.perform(registration(BODY)).andExpect(status().isTooManyRequests()).andExpect(header().string("Retry-After", "60"));
			http.perform(post(URI.create("/oauth2/%72egister")).contentType(MediaType.APPLICATION_JSON).content(BODY)).andExpect(status().isTooManyRequests());
			time.pass(Duration.ofSeconds(59));
			http.perform(registration(BODY)).andExpect(status().isTooManyRequests()).andExpect(header().string("Retry-After", "1"));
			time.pass(Duration.ofSeconds(1));
			http.perform(registration(BODY)).andExpect(status().isCreated());
		} finally {
			time.goOn();
		}
	}

	private int rows(String where, Object value) {
		return jdbc.sql("SELECT count(*) FROM identity." + where + " = :value").param("value", value).query(Integer.class).single();
	}

	private GmId account(String name, String email) {
		return signIn.with(new ExternalIdentity("test", UUID.randomUUID().toString()), new Account.Profile(name, email)).id();
	}

	private static void assertInvalidGrant(MockHttpServletResponse response) throws Exception {
		assertThat(response.getStatus()).isEqualTo(400);
		assertThat(JsonPath.<String>read(response.getContentAsString(), "$.error")).isEqualTo("invalid_grant");
	}
}
