package ch.gdevxy.gemumasuta.identity.adapter.in.web;

import ch.gdevxy.gemumasuta.identity.domain.Account;
import java.util.List;
import java.util.Locale;
import java.util.function.Function;
import org.jspecify.annotations.Nullable;
import org.springframework.security.config.oauth2.client.CommonOAuth2Provider;
import org.springframework.security.oauth2.client.registration.ClientRegistration;
import org.springframework.security.oauth2.core.AuthorizationGrantType;
import org.springframework.security.oauth2.core.user.OAuth2User;
import org.springframework.util.StringUtils;

/** Everything that differs between the providers. One more is one more entry here, with its client in the settings. */
enum SignInProvider {

	GOOGLE(IdentitySettings::google, CommonOAuth2Provider.GOOGLE::getBuilder, List.of("name"), "email_verified"),
	GITHUB(IdentitySettings::github, CommonOAuth2Provider.GITHUB::getBuilder, List.of("name", "login"), null),
	DISCORD(IdentitySettings::discord, SignInProvider::discord, List.of("global_name", "username"), "verified");

	private static final String EMAIL = "email";

	private final Function<IdentitySettings, IdentitySettings.Client> client;
	private final Function<String, ClientRegistration.Builder> addresses;
	private final List<String> names;
	private final @Nullable String emailVerified;

	/**
	 * @param names where the name is, the best one first
	 * @param emailVerified where it says whether the email address is theirs, null when it only shares such
	 */
	SignInProvider(Function<IdentitySettings, IdentitySettings.Client> client, Function<String, ClientRegistration.Builder> addresses, List<String> names,
			@Nullable String emailVerified) {
		this.client = client;
		this.addresses = addresses;
		this.names = names;
		this.emailVerified = emailVerified;
	}

	private static ClientRegistration.Builder discord(String id) {
		return ClientRegistration.withRegistrationId(id)
				.clientName("Discord")
				.authorizationGrantType(AuthorizationGrantType.AUTHORIZATION_CODE)
				.scope("identify", EMAIL)
				.authorizationUri("https://discord.com/oauth2/authorize")
				.tokenUri("https://discord.com/api/oauth2/token")
				.userInfoUri("https://discord.com/api/users/@me")
				.userNameAttributeName("id");
	}

	static SignInProvider of(ClientRegistration registration) {
		return valueOf(registration.getRegistrationId().toUpperCase(Locale.ROOT));
	}

	String id() {
		return name().toLowerCase(Locale.ROOT);
	}

	IdentitySettings.Client clientIn(IdentitySettings settings) {
		return client.apply(settings);
	}

	ClientRegistration.Builder registration() {
		return addresses.apply(id());
	}

	Account.Profile profileOf(OAuth2User user) {
		var name = names.stream().<String>map(user::getAttribute).filter(StringUtils::hasText).findFirst().orElse(null);
		var unverified = emailVerified != null && Boolean.FALSE.equals(user.getAttribute(emailVerified));
		return new Account.Profile(name, unverified ? null : user.getAttribute(EMAIL));
	}
}
