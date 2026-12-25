package ch.gdevxy.gemumasuta.identity.adapter.in.web;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.containsString;
import static org.hamcrest.Matchers.startsWith;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.redirectedUrl;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import ch.gdevxy.gemumasuta.identity.IdentityTest;
import ch.gdevxy.gemumasuta.identity.application.SignIn;
import ch.gdevxy.gemumasuta.shared.GmId;
import com.sun.net.httpserver.HttpServer;
import java.io.IOException;
import java.net.InetAddress;
import java.net.InetSocketAddress;
import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.util.Map;
import java.util.UUID;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.security.oauth2.client.oidc.userinfo.OidcUserRequest;
import org.springframework.security.oauth2.client.registration.ClientRegistration;
import org.springframework.security.oauth2.client.userinfo.OAuth2UserRequest;
import org.springframework.security.oauth2.core.OAuth2AccessToken;
import org.springframework.security.oauth2.core.OAuth2AccessToken.TokenType;
import org.springframework.security.oauth2.core.oidc.OidcIdToken;
import org.springframework.security.oauth2.core.user.OAuth2User;
import org.springframework.test.web.servlet.MockMvc;

@IdentityTest
class ProviderSignInTest {

	@Autowired
	MockMvc http;
	@Autowired
	SignInProviders providers;
	@Autowired
	ProviderSignIn providerSignIn;
	@Autowired
	SignIn signIn;

	private HttpServer github;
	private String githubUser;

	@BeforeEach
	void startGithub() throws IOException {
		github = HttpServer.create(new InetSocketAddress(InetAddress.getLoopbackAddress(), 0), 0);
		github.createContext("/user", exchange -> {
			var body = githubUser.getBytes(StandardCharsets.UTF_8);
			exchange.getResponseHeaders().add("Content-Type", "application/json");
			exchange.sendResponseHeaders(200, body.length);
			exchange.getResponseBody().write(body);
			exchange.close();
		});
		github.start();
	}

	@AfterEach
	void stopGithub() {
		github.stop(0);
	}

	@ParameterizedTest
	@ValueSource(strings = {"google", "github"})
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
				.andExpect(redirectedUrl("/?sign-in-failed"));
	}

	@Test
	void a_github_user_is_named_after_their_account_and_recognised_next_time() {
		var subject = UUID.randomUUID().toString();
		githubUser = "{\"id\":\"%s\",\"login\":\"nova\",\"name\":null,\"email\":null}".formatted(subject);
		var first = providerSignIn.loadOAuth2User(githubRequest());
		githubUser = "{\"id\":\"%s\",\"login\":\"nova\",\"name\":\"Nova Reyes\",\"email\":\"nova@example.org\"}".formatted(subject);
		var second = providerSignIn.loadOAuth2User(githubRequest());

		assertThat(second.getName()).isEqualTo(first.getName());
		assertThat(accountOf(second).name()).isEqualTo("Nova Reyes");
		assertThat(accountOf(second).email()).isEqualTo("nova@example.org");
	}

	@Test
	void the_same_email_at_another_provider_is_another_account() {
		githubUser = "{\"id\":\"%s\",\"login\":\"nova\",\"email\":\"nova@example.org\"}".formatted(UUID.randomUUID());

		var viaGithub = providerSignIn.loadOAuth2User(githubRequest());
		var viaGoogle = providerSignIn.loadOidcUser(googleRequest("nova@example.org"));

		assertThat(viaGoogle.getName()).isNotEqualTo(viaGithub.getName());
		assertThat(accountOf(viaGoogle).name()).isEqualTo("Nova");
		assertThat(accountOf(viaGoogle).email()).isEqualTo("nova@example.org");
	}

	private MeResponse accountOf(OAuth2User user) {
		return MeResponse.of(signIn.account(new GmId(UUID.fromString(user.getName()))));
	}

	private OAuth2UserRequest githubRequest() {
		var registration = ClientRegistration.withClientRegistration(providers.findByRegistrationId("github"))
				.userInfoUri("http://localhost:" + github.getAddress().getPort() + "/user")
				.build();
		return new OAuth2UserRequest(registration, token());
	}

	private OidcUserRequest googleRequest(String email) {
		var registration = ClientRegistration.withClientRegistration(providers.findByRegistrationId("google"))
				.userInfoUri(null)
				.build();
		var claims = Map.<String, Object>of("sub", UUID.randomUUID().toString(), "name", "Nova", "email", email);
		var idToken = new OidcIdToken("id-token", Instant.now(), Instant.now().plusSeconds(60), claims);
		return new OidcUserRequest(registration, token(), idToken);
	}

	private static OAuth2AccessToken token() {
		return new OAuth2AccessToken(TokenType.BEARER, "token", Instant.now(), Instant.now().plusSeconds(60));
	}
}
