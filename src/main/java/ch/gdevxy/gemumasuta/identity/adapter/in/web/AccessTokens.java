package ch.gdevxy.gemumasuta.identity.adapter.in.web;

import java.time.Instant;
import java.util.Base64;
import org.jspecify.annotations.Nullable;
import org.springframework.security.crypto.keygen.Base64StringKeyGenerator;
import org.springframework.security.crypto.keygen.StringKeyGenerator;
import org.springframework.security.oauth2.core.OAuth2AccessToken;
import org.springframework.security.oauth2.core.OAuth2RefreshToken;
import org.springframework.security.oauth2.core.OAuth2Token;
import org.springframework.security.oauth2.server.authorization.OAuth2TokenType;
import org.springframework.security.oauth2.server.authorization.token.OAuth2TokenContext;
import org.springframework.security.oauth2.server.authorization.token.OAuth2TokenGenerator;
import org.springframework.stereotype.Component;

/** Issues random values that mean nothing outside the database. Spring's own generator denies a refresh token to assistants without a secret. */
@Component
class AccessTokens implements OAuth2TokenGenerator<OAuth2Token> {

	private final StringKeyGenerator values = new Base64StringKeyGenerator(Base64.getUrlEncoder().withoutPadding(), 32);

	@Override
	public @Nullable OAuth2Token generate(OAuth2TokenContext context) {
		var now = Instant.now();
		var settings = context.getRegisteredClient().getTokenSettings();
		if (OAuth2TokenType.ACCESS_TOKEN.equals(context.getTokenType())) {
			return new OAuth2AccessToken(OAuth2AccessToken.TokenType.BEARER, values.generateKey(), now, now.plus(settings.getAccessTokenTimeToLive()),
					context.getAuthorizedScopes());
		}
		if (OAuth2TokenType.REFRESH_TOKEN.equals(context.getTokenType())) {
			return new OAuth2RefreshToken(values.generateKey(), now, now.plus(settings.getRefreshTokenTimeToLive()));
		}
		return null;
	}
}
