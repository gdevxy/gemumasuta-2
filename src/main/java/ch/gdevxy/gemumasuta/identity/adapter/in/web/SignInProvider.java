package ch.gdevxy.gemumasuta.identity.adapter.in.web;

import ch.gdevxy.gemumasuta.identity.domain.Account;
import java.net.URI;
import java.util.List;
import java.util.Locale;
import java.util.Optional;
import java.util.function.Function;
import org.jspecify.annotations.Nullable;
import org.springframework.security.config.oauth2.client.CommonOAuth2Provider;
import org.springframework.security.oauth2.client.registration.ClientRegistration;
import org.springframework.security.oauth2.core.AuthorizationGrantType;
import org.springframework.security.oauth2.core.user.OAuth2User;
import org.springframework.util.StringUtils;

/** Everything that differs between the providers. One more is one more entry here, with its client in the settings. */
enum SignInProvider {

	GOOGLE(IdentitySettings::google, CommonOAuth2Provider.GOOGLE::getBuilder, List.of("name"), "email_verified", SignInProvider::googlePicture),
	GITHUB(IdentitySettings::github, CommonOAuth2Provider.GITHUB::getBuilder, List.of("name", "login"), null, SignInProvider::githubPicture),
	DISCORD(IdentitySettings::discord, SignInProvider::discord, List.of("global_name", "username"), "verified", SignInProvider::discordPicture);

	private static final String EMAIL = "email";

	private final Function<IdentitySettings, IdentitySettings.Client> client;
	private final Function<String, ClientRegistration.Builder> addresses;
	private final List<String> names;
	private final @Nullable String emailVerified;
	private final Function<OAuth2User, @Nullable String> picture;

	/**
	 * @param names where the name is, the best one first
	 * @param emailVerified where it says whether the email address is theirs, null when it only shares such
	 * @param picture the address of their picture, in a size that is sharp wherever it is shown
	 */
	SignInProvider(Function<IdentitySettings, IdentitySettings.Client> client, Function<String, ClientRegistration.Builder> addresses, List<String> names,
			@Nullable String emailVerified, Function<OAuth2User, @Nullable String> picture) {
		this.client = client;
		this.addresses = addresses;
		this.names = names;
		this.emailVerified = emailVerified;
		this.picture = picture;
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

	/** Empty when they have none there. */
	Optional<URI> pictureOf(OAuth2User user) {
		try {
			return Optional.ofNullable(picture.apply(user)).filter(StringUtils::hasText).map(URI::create).filter(URI::isAbsolute);
		} catch (IllegalArgumentException _) {
			return Optional.empty();
		}
	}

	private static @Nullable String googlePicture(OAuth2User user) {
		String address = user.getAttribute("picture");
		return address == null ? null : address.replaceFirst("=s\\d+-c$", "=s384-c");
	}

	private static @Nullable String githubPicture(OAuth2User user) {
		String address = user.getAttribute("avatar_url");
		return address == null ? null : address + (address.contains("?") ? "&" : "?") + "s=384";
	}

	private static @Nullable String discordPicture(OAuth2User user) {
		String avatar = user.getAttribute("avatar");
		return avatar == null ? null : "https://cdn.discordapp.com/avatars/%s/%s.png?size=512".formatted(user.getName(), avatar);
	}
}
