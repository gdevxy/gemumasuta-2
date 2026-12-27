package ch.gdevxy.gemumasuta.identity.adapter.in.web;

import static ch.gdevxy.gemumasuta.identity.adapter.in.web.AssistantFlow.CLAUDE;
import static ch.gdevxy.gemumasuta.identity.adapter.in.web.AssistantFlow.clientOf;
import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.hasSize;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.doReturn;
import static org.mockito.Mockito.when;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.user;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import ch.gdevxy.gemumasuta.bookshelf.Bookshelf;
import ch.gdevxy.gemumasuta.identity.IdentityTest;
import ch.gdevxy.gemumasuta.identity.application.SignIn;
import ch.gdevxy.gemumasuta.identity.domain.Account;
import ch.gdevxy.gemumasuta.identity.domain.Connections;
import ch.gdevxy.gemumasuta.identity.domain.ExternalIdentity;
import ch.gdevxy.gemumasuta.shared.GmId;
import com.jayway.jsonpath.JsonPath;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.mock.web.MockHttpServletResponse;
import org.springframework.session.FindByIndexNameSessionRepository;
import org.springframework.test.context.bean.override.mockito.MockitoSpyBean;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;
import org.springframework.util.LinkedMultiValueMap;

@IdentityTest
@Import(TimeForLimits.class)
class ConnectionTest {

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
	@MockitoSpyBean
	GuestList guests;
	@Autowired
	Bookshelf bookshelf;

	private AssistantFlow assistant;
	private GmId gm;
	private GmId other;

	@BeforeEach
	void signUp() {
		assistant = new AssistantFlow(http);
		gm = account("Nova", "nova@example.org");
		other = account("Kestrel", "kestrel@example.org");
	}

	@ParameterizedTest
	@CsvSource(delimiter = '|', nullValues = "missing", value = {"true | true", "false | false", "missing | false", "yes | false", "TRUE | false"})
	void books_are_read_only_after_a_clear_yes(String answer, boolean allowed) throws Exception {
		var more = new LinkedMultiValueMap<String, String>();
		Optional.ofNullable(answer).ifPresent(books -> more.add("books", books));
		var state = assistant.askFor(clientOf(CLAUDE), CLAUDE, gm);

		var tokens = assistant.allow(clientOf(CLAUDE), state, gm, more);

		assertThat(connections.using(tokens.access()).orElseThrow().books()).isEqualTo(allowed);
		http.perform(get("/api/connections").with(user(gm.value().toString()))).andExpect(jsonPath("$[0].books").value(allowed));
	}

	@Test
	void two_answers_about_books_are_no_yes() throws Exception {
		var more = new LinkedMultiValueMap<String, String>();
		more.addAll("books", List.of("true", "true"));

		var tokens = assistant.allow(clientOf(CLAUDE), assistant.askFor(clientOf(CLAUDE), CLAUDE, gm), gm, more);

		assertThat(connections.using(tokens.access()).orElseThrow().books()).isFalse();
	}

	@Test
	void books_are_allowed_and_closed_later_at_once_and_for_renewed_access_too() throws Exception {
		var tokens = assistant.connect(CLAUDE, gm);

		change(gm, "{\"books\": true}").andExpect(status().isOk()).andExpect(jsonPath("$.books").value(true)).andExpect(jsonPath("$.assistant").value("Claude"));
		assertThat(connections.using(tokens.access()).orElseThrow().books()).isTrue();

		var renewed = AssistantFlow.tokens(assistant.renew(clientOf(CLAUDE), tokens.refresh()));
		assertThat(connections.using(renewed.access()).orElseThrow().books()).isTrue();

		change(gm, "{\"books\": false}").andExpect(jsonPath("$.books").value(false));
		assertThat(connections.using(renewed.access()).orElseThrow().books()).isFalse();
	}

	@Test
	void only_its_game_master_decides_what_a_connection_may_read() throws Exception {
		var tokens = assistant.connect(CLAUDE, gm);

		change(other, "{\"books\": true}").andExpect(status().isNotFound());
		change(gm, "{}").andExpect(status().isBadRequest());
		http.perform(put("/api/connections/{id}", connections.of(gm).getFirst().id()).header("Authorization", "Bearer " + tokens.access()).with(csrf())
				.contentType(MediaType.APPLICATION_JSON).content("{\"books\": true}")).andExpect(status().isUnauthorized());

		assertThat(connections.using(tokens.access()).orElseThrow().books()).isFalse();
	}

	@Test
	void an_answered_question_cannot_be_answered_differently_about_books() throws Exception {
		var state = assistant.askFor(clientOf(CLAUDE), CLAUDE, gm);
		connections.answerBooks(other, state, true);
		var tokens = assistant.allow(clientOf(CLAUDE), state, gm);

		connections.answerBooks(gm, state, true);

		assertThat(connections.using(tokens.access()).orElseThrow().books()).isFalse();
	}

	@Test
	void the_question_says_whether_there_are_books_to_ask_about() throws Exception {
		when(bookshelf.hasBooks(gm)).thenReturn(true);
		var mine = assistant.askFor(clientOf(CLAUDE), CLAUDE, gm);
		var theirs = assistant.askFor(clientOf(CLAUDE), CLAUDE, other);

		http.perform(get("/api/connections/question").queryParam("state", mine).with(user(gm.value().toString()))).andExpect(jsonPath("$.hasBooks").value(true));
		http.perform(get("/api/connections/question").queryParam("state", theirs).with(user(other.value().toString()))).andExpect(jsonPath("$.hasBooks").value(false));
	}

	private ResultActions change(GmId who, String body) throws Exception {
		return http.perform(put("/api/connections/{id}", connections.of(gm).getFirst().id()).with(user(who.value().toString())).with(csrf())
				.contentType(MediaType.APPLICATION_JSON).content(body));
	}

	@Test
	void a_game_master_sees_only_their_own_connections() throws Exception {
		assistant.connect(CLAUDE, gm);
		assistant.connect(CLAUDE, other);
		assistant.askFor(clientOf(CLAUDE), CLAUDE, gm);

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
		var clientId = clientOf(CLAUDE);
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
		var clientId = clientOf(CLAUDE);
		var tokens = assistant.allow(clientId, assistant.askFor(clientId, CLAUDE, gm), gm);
		doReturn(false).when(guests).invites(any());

		assertInvalidGrant(assistant.renew(clientId, tokens.refresh()));

		assertThat(connections.using(tokens.access())).isEmpty();
		assertThat(connections.of(gm)).isEmpty();
	}

	@Test
	void a_connection_unused_for_30_days_ends() throws Exception {
		var clientId = clientOf(CLAUDE);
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
	void a_spent_token_is_remembered_only_until_it_would_have_expired() throws Exception {
		var clientId = clientOf(CLAUDE);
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
