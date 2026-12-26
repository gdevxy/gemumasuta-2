package ch.gdevxy.gemumasuta.identity.adapter.in.web;

import ch.gdevxy.gemumasuta.identity.application.SignIn;
import ch.gdevxy.gemumasuta.identity.domain.Connections;
import ch.gdevxy.gemumasuta.shared.GmId;
import java.time.Instant;
import java.util.Base64;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.jspecify.annotations.Nullable;
import org.springframework.security.crypto.keygen.Base64StringKeyGenerator;
import org.springframework.security.crypto.keygen.StringKeyGenerator;
import org.springframework.security.oauth2.core.OAuth2AccessToken;
import org.springframework.security.oauth2.core.OAuth2AuthenticationException;
import org.springframework.security.oauth2.core.OAuth2ErrorCodes;
import org.springframework.security.oauth2.core.OAuth2RefreshToken;
import org.springframework.security.oauth2.core.OAuth2Token;
import org.springframework.security.oauth2.server.authorization.OAuth2TokenType;
import org.springframework.security.oauth2.server.authorization.token.OAuth2TokenContext;
import org.springframework.security.oauth2.server.authorization.token.OAuth2TokenGenerator;
import org.springframework.stereotype.Component;

/** Issues random values that mean nothing outside the database. Spring's own generator denies a refresh token to assistants without a secret. */
@Component
@RequiredArgsConstructor
class AccessTokens implements OAuth2TokenGenerator<OAuth2Token> {

	private final SignIn signIn;
	private final GuestList guests;
	private final Connections connections;
	private final StringKeyGenerator values = new Base64StringKeyGenerator(Base64.getUrlEncoder().withoutPadding(), 32);

	@Override
	public @Nullable OAuth2Token generate(OAuth2TokenContext context) {
		var now = Instant.now();
		var settings = context.getRegisteredClient().getTokenSettings();
		if (OAuth2TokenType.ACCESS_TOKEN.equals(context.getTokenType())) {
			checkInvitation(new GmId(UUID.fromString(context.getPrincipal().getName())));
			return new OAuth2AccessToken(OAuth2AccessToken.TokenType.BEARER, values.generateKey(), now, now.plus(settings.getAccessTokenTimeToLive()),
					context.getAuthorizedScopes());
		}
		if (OAuth2TokenType.REFRESH_TOKEN.equals(context.getTokenType())) {
			return new OAuth2RefreshToken(values.generateKey(), now, now.plus(settings.getRefreshTokenTimeToLive()));
		}
		return null;
	}

	private void checkInvitation(GmId gm) {
		if (!guests.invites(signIn.account(gm).profile().email())) {
			connections.endAll(gm);
			throw new OAuth2AuthenticationException(OAuth2ErrorCodes.INVALID_GRANT);
		}
	}
}
