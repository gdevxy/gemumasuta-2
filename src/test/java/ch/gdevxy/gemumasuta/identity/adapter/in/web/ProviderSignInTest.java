package ch.gdevxy.gemumasuta.identity.adapter.in.web;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.containsString;
import static org.hamcrest.Matchers.startsWith;
import static org.mockito.Mockito.doReturn;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.redirectedUrl;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import ch.gdevxy.gemumasuta.identity.IdentityTest;
import ch.gdevxy.gemumasuta.identity.application.SignIn;
import ch.gdevxy.gemumasuta.identity.domain.Account;
import ch.gdevxy.gemumasuta.shared.GmId;
import jakarta.servlet.http.Cookie;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.util.Base64;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.security.oauth2.client.authentication.OAuth2LoginAuthenticationToken;
import org.springframework.security.oauth2.core.OAuth2AccessToken;
import org.springframework.security.oauth2.core.OAuth2AccessToken.TokenType;
import org.springframework.security.oauth2.core.endpoint.OAuth2AuthorizationExchange;
import org.springframework.security.oauth2.core.endpoint.OAuth2AuthorizationRequest;
import org.springframework.security.oauth2.core.endpoint.OAuth2AuthorizationResponse;
import org.springframework.security.oauth2.core.oidc.OidcIdToken;
import org.springframework.security.oauth2.core.oidc.user.DefaultOidcUser;
import org.springframework.test.context.bean.override.mockito.MockitoSpyBean;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;

@IdentityTest
class ProviderSignInTest {

	@Autowired
	MockMvc http;
	@MockitoSpyBean
	SignInProviders providers;
	@Autowired
	ProviderSignIn providerSignIn;
	@Autowired
	SignIn signIn;
	@Autowired
	JdbcClient jdbc;

	private PretendProvider github;
	private PretendProvider discord;

	@BeforeEach
	void startProviders() throws IOException {
		github = standingInFor("github");
		discord = standingInFor("discord");
	}

	private PretendProvider standingInFor(String name) throws IOException {
		var provider = new PretendProvider();
		doReturn(provider.insteadOf(providers.findByRegistrationId(name))).when(providers).findByRegistrationId(name);
		return provider;
	}

	@AfterEach
	void stopProviders() {
		github.close();
		discord.close();
	}

	@ParameterizedTest
	@ValueSource(strings = {"google", "github", "discord"})
	void sign_in_keeps_the_callback_address_the_providers_already_know(String provider) throws Exception {
		http.perform(get("/oauth2/authorization/" + provider))
				.andExpect(status().isFound())
				.andExpect(header().string("Location", startsWith("https://")))
				.andExpect(header().string("Location", containsString("client_id=" + provider + "-id")))
				.andExpect(header().string("Location", containsString("redirect_uri=http://localhost/gemumasuta/login/oauth2/code/" + provider)));
	}

	@Test
	void a_callback_nobody_asked_for_ends_on_the_front_page() throws Exception {
		http.perform(get("/gemumasuta/login/oauth2/code/github").param("code", "x").param("state", "y"))
				.andExpect(redirectedUrl("/sign-in?failed"));
	}

	@Test
	void a_github_user_is_named_after_their_account_and_recognised_next_time() throws Exception {
		var subject = UUID.randomUUID().toString();
		github.knows("nova", "{\"id\": \"%s\", \"login\": \"nova\", \"name\": null, \"email\": null}".formatted(subject));
		var first = signInWith("github");
		me(first).andExpect(jsonPath("$.name").value("nova")).andExpect(jsonPath("$.email").isEmpty());
		github.knows("nova", "{\"id\": \"%s\", \"login\": \"nova\", \"name\": \"Nova Reyes\", \"email\": \"nova@example.org\"}".formatted(subject));

		var second = signInWith("github");

		assertThat(accountOf(second)).isEqualTo(accountOf(first));
		me(second).andExpect(jsonPath("$.name").value("Nova Reyes")).andExpect(jsonPath("$.email").value("nova@example.org"));
	}

	@Test
	void the_same_email_at_another_provider_is_another_account() throws Exception {
		github.knows("nova", "{\"id\": \"%s\", \"login\": \"nova\", \"email\": \"nova@example.org\"}".formatted(UUID.randomUUID()));

		var viaGithub = accountOf(signInWith("github"));
		var viaGoogle = accountOfGoogleUser(Map.of("name", "Nova", "email", "nova@example.org"));

		assertThat(viaGoogle.id()).isNotEqualTo(viaGithub);
		assertThat(viaGoogle.profile()).isEqualTo(new Account.Profile("Nova", "nova@example.org"));
	}

	@Test
	void discord_is_asked_for_the_name_and_the_address_and_nothing_else() throws Exception {
		http.perform(get("/oauth2/authorization/discord"))
				.andExpect(header().string("Location", startsWith("https://discord.com/oauth2/authorize?")))
				.andExpect(header().string("Location", containsString("scope=identify%20email&")));
	}

	@Test
	void a_discord_user_is_recognised_by_their_id_and_not_by_their_username() throws Exception {
		var id = UUID.randomUUID().toString();
		discord.knows("nova", discordUser(id, "\"username\": \"nova\""));
		var before = signInWith("discord");

		discord.knows("nova", discordUser(id, "\"username\": \"reyes\""));
		var renamed = signInWith("discord");
		discord.knows("nova", discordUser(UUID.randomUUID().toString(), "\"username\": \"nova\""));
		var whoeverHasTheNameNow = signInWith("discord");

		assertThat(accountOf(renamed)).isEqualTo(accountOf(before));
		me(renamed).andExpect(jsonPath("$.name").value("reyes"));
		assertThat(accountOf(whoeverHasTheNameNow)).isNotEqualTo(accountOf(before));
	}

	@Test
	void the_display_name_wins_over_the_username() throws Exception {
		discord.knows("nova", discordUser("\"username\": \"nova\", \"global_name\": \"Nova Reyes\", \"email\": \"nova@example.org\", \"verified\": true"));

		me(signInWith("discord")).andExpect(jsonPath("$.name").value("Nova Reyes")).andExpect(jsonPath("$.email").value("nova@example.org"));
	}

	@ParameterizedTest
	@ValueSource(strings = {"\"username\": \"nova\"", "\"username\": \"nova\", \"global_name\": null, \"email\": null, \"verified\": false"})
	void a_discord_user_without_an_email_address_comes_in(String user) throws Exception {
		discord.knows("nova", discordUser(user));

		me(signInWith("discord")).andExpect(jsonPath("$.name").value("nova")).andExpect(jsonPath("$.email").isEmpty());
	}

	@Test
	void a_name_of_only_emoji_is_kept() throws Exception {
		discord.knows("nova", discordUser("\"username\": \"nova\", \"global_name\": \"\ud83c\udfb2\ud83d\udc09\""));

		me(signInWith("discord")).andExpect(jsonPath("$.name").value("\ud83c\udfb2\ud83d\udc09"));
	}

	@Test
	void an_unverified_address_is_not_kept() throws Exception {
		discord.knows("nova", discordUser("\"username\": \"nova\", \"email\": \"nova@example.org\", \"verified\": false"));

		me(signInWith("discord")).andExpect(jsonPath("$.email").isEmpty());
		assertThat(accountOfGoogleUser(Map.of("name", "Nova", "email", "nova@example.org", "email_verified", false)).profile().email()).isNull();
		assertThat(accountOfGoogleUser(Map.of("name", "Nova", "email", "nova@example.org", "email_verified", true)).profile().email()).isEqualTo("nova@example.org");
	}

	private static String discordUser(String fields) {
		return discordUser(UUID.randomUUID().toString(), fields);
	}

	private static String discordUser(String id, String fields) {
		return "{\"id\": \"%s\", %s}".formatted(id, fields);
	}

	@Test
	void the_session_keeps_nothing_of_what_the_provider_said() throws Exception {
		github.knows("nova", "{\"id\": \"%s\", \"login\": \"nova-at-github\"}".formatted(UUID.randomUUID()));

		var session = signInWith("github");

		assertThat(jdbc.sql("SELECT count(*) FROM identity.web_session_attributes a JOIN identity.web_session s ON s.primary_id = a.session_primary_id "
						+ "WHERE s.session_id = :id AND position('nova-at-github'::bytea IN a.attribute_bytes) > 0")
				.param("id", idOf(session)).query(Integer.class).single()).isZero();
	}

	/** Through the browser: there, back with the code of Nova, and in. */
	private Cookie signInWith(String provider) throws Exception {
		var begun = http.perform(get("/oauth2/authorization/" + provider)).andReturn().getResponse();
		return http.perform(get(SignInProviders.CALLBACK_PATH + provider).param("code", "nova")
						.param("state", AssistantFlow.parameter(begun.getRedirectedUrl(), "state")).cookie(begun.getCookie("SESSION")))
				.andExpect(redirectedUrl("/")).andReturn().getResponse().getCookie("SESSION");
	}

	private ResultActions me(Cookie session) throws Exception {
		return http.perform(get("/api/me").cookie(session)).andExpect(status().isOk());
	}

	private GmId accountOf(Cookie session) {
		return new GmId(UUID.fromString(jdbc.sql("SELECT principal_name FROM identity.web_session WHERE session_id = :id").param("id", idOf(session))
				.query(String.class).single()));
	}

	private static String idOf(Cookie session) {
		return new String(Base64.getDecoder().decode(session.getValue()), StandardCharsets.UTF_8);
	}

	/** Google signs what it says, which nobody can play here, so this begins after the signature was checked. */
	private Account accountOfGoogleUser(Map<String, Object> claims) {
		var all = new HashMap<>(claims);
		all.put("sub", UUID.randomUUID().toString());
		var user = new DefaultOidcUser(List.of(), new OidcIdToken("id-token", Instant.now(), Instant.now().plusSeconds(60), all));
		var google = providers.findByRegistrationId("google");
		var asked = OAuth2AuthorizationRequest.authorizationCode().authorizationUri(google.getProviderDetails().getAuthorizationUri()).clientId(google.getClientId())
				.state("state").build();
		var answered = OAuth2AuthorizationResponse.success("code").redirectUri(google.getRedirectUri()).state("state").build();
		var token = new OAuth2AccessToken(TokenType.BEARER, "token", Instant.now(), Instant.now().plusSeconds(60));
		var signedIn = providerSignIn.signIn(new OAuth2LoginAuthenticationToken(google, new OAuth2AuthorizationExchange(asked, answered), user, List.of(), token));
		return signIn.account(new GmId(UUID.fromString(signedIn.getName())));
	}
}
