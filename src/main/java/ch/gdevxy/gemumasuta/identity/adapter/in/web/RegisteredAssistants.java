package ch.gdevxy.gemumasuta.identity.adapter.in.web;

import ch.gdevxy.gemumasuta.identity.application.AssistantRights;
import java.net.URI;
import java.net.URISyntaxException;
import java.time.Instant;
import java.util.Base64;
import java.util.List;
import java.util.Set;
import java.util.UUID;
import org.jspecify.annotations.Nullable;
import org.springframework.core.convert.converter.Converter;
import org.springframework.security.crypto.keygen.Base64StringKeyGenerator;
import org.springframework.security.crypto.keygen.StringKeyGenerator;
import org.springframework.security.oauth2.core.OAuth2AuthenticationException;
import org.springframework.security.oauth2.core.OAuth2ErrorCodes;
import org.springframework.security.oauth2.server.authorization.OAuth2ClientRegistration;
import org.springframework.security.oauth2.server.authorization.client.RegisteredClient;

/** Anybody may register an assistant, so a registration grants nothing but the chance to ask a game master. */
final class RegisteredAssistants implements Converter<OAuth2ClientRegistration, RegisteredClient> {

	private static final String CLAUDE = "https://claude.ai/api/mcp/auth_callback";
	private static final Set<String> THIS_COMPUTER = Set.of("localhost", "127.0.0.1");
	private static final int LONGEST_NAME = 60;
	private static final int LONGEST_ADDRESS = 500;
	private static final int MOST_ADDRESSES = 10;

	private final StringKeyGenerator clientIds = new Base64StringKeyGenerator(Base64.getUrlEncoder().withoutPadding(), 32);

	@Override
	public RegisteredClient convert(OAuth2ClientRegistration asked) {
		return AssistantRights.of(UUID.randomUUID().toString(), clientIds.generateKey(), readable(asked.getClientName()), asked.getRedirectUris(), Instant.now());
	}

	static void check(OAuth2ClientRegistration asked) {
		List<String> redirectUris = asked.getRedirectUris();
		if (redirectUris == null || redirectUris.isEmpty() || redirectUris.size() > MOST_ADDRESSES
				|| !redirectUris.stream().allMatch(RegisteredAssistants::mayReceiveAccess)) {
			throw new OAuth2AuthenticationException(OAuth2ErrorCodes.INVALID_REDIRECT_URI);
		}
	}

	/** Claude, or a program on the game master's own computer. */
	static boolean mayReceiveAccess(@Nullable String redirectUri) {
		return CLAUDE.equals(redirectUri) || onThisComputer(redirectUri) != null;
	}

	/** An assistant on the game master's own computer gets another port each time. Everything else has to be as registered. */
	static boolean mayReceiveAccess(@Nullable String redirectUri, RegisteredClient assistant) {
		if (!mayReceiveAccess(redirectUri)) {
			return false;
		}
		if (assistant.getRedirectUris().contains(redirectUri)) {
			return true;
		}
		var asked = onThisComputer(redirectUri);
		return asked != null && assistant.getRedirectUris().stream()
				.map(RegisteredAssistants::onThisComputer)
				.anyMatch(known -> known != null && known.getHost().equals(asked.getHost()) && known.getRawPath().equals(asked.getRawPath()));
	}

	private static @Nullable URI onThisComputer(@Nullable String redirectUri) {
		if (redirectUri == null || redirectUri.length() > LONGEST_ADDRESS) {
			return null;
		}
		try {
			var uri = new URI(redirectUri);
			boolean plain = uri.getRawUserInfo() == null && uri.getRawQuery() == null && uri.getRawFragment() == null
					&& uri.toASCIIString().equals(redirectUri);
			return plain && "http".equals(uri.getScheme()) && uri.getHost() != null && THIS_COMPUTER.contains(uri.getHost()) ? uri : null;
		} catch (URISyntaxException e) {
			return null;
		}
	}

	/** Game masters read the name before they allow anything, so it must not hide or reorder what stands around it. */
	private static String readable(@Nullable String name) {
		var visible = name == null ? "" : name.replaceAll("\\p{C}", "").strip();
		var shortened = visible.codePoints().limit(LONGEST_NAME).collect(StringBuilder::new, StringBuilder::appendCodePoint, StringBuilder::append).toString().strip();
		return shortened.isEmpty() ? "An assistant" : shortened;
	}
}
