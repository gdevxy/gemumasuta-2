package ch.gdevxy.gemumasuta.identity.application;

import java.time.Duration;
import java.time.Instant;
import java.util.Collection;
import org.springframework.security.oauth2.core.AuthorizationGrantType;
import org.springframework.security.oauth2.core.ClientAuthenticationMethod;
import org.springframework.security.oauth2.server.authorization.client.RegisteredClient;
import org.springframework.security.oauth2.server.authorization.settings.ClientSettings;
import org.springframework.security.oauth2.server.authorization.settings.OAuth2TokenFormat;
import org.springframework.security.oauth2.server.authorization.settings.TokenSettings;

/** Every assistant gets the same rights, whatever it asks for when it registers. */
public final class AssistantRights {

	public static final String SCOPE = "stories";

	private static final Duration ACCESS_LASTS = Duration.ofHours(1);
	private static final Duration UNUSED_CONNECTION_LASTS = Duration.ofDays(30);

	private AssistantRights() {
	}

	public static RegisteredClient of(String id, String clientId, String name, Collection<String> redirectUris, Instant since) {
		return RegisteredClient.withId(id)
				.clientId(clientId)
				.clientIdIssuedAt(since)
				.clientName(name)
				.clientAuthenticationMethod(ClientAuthenticationMethod.NONE)
				.authorizationGrantType(AuthorizationGrantType.AUTHORIZATION_CODE)
				.authorizationGrantType(AuthorizationGrantType.REFRESH_TOKEN)
				.redirectUris(uris -> uris.addAll(redirectUris))
				.scope(SCOPE)
				.clientSettings(ClientSettings.builder().requireProofKey(true).requireAuthorizationConsent(true).build())
				.tokenSettings(TokenSettings.builder()
						.accessTokenFormat(OAuth2TokenFormat.REFERENCE)
						.accessTokenTimeToLive(ACCESS_LASTS)
						.refreshTokenTimeToLive(UNUSED_CONNECTION_LASTS)
						.reuseRefreshTokens(false)
						.build())
				.build();
	}
}
