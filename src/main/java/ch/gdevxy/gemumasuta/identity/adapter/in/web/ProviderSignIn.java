package ch.gdevxy.gemumasuta.identity.adapter.in.web;

import ch.gdevxy.gemumasuta.identity.application.SignIn;
import ch.gdevxy.gemumasuta.identity.domain.Account;
import ch.gdevxy.gemumasuta.identity.domain.ExternalIdentity;
import java.util.Map;
import lombok.RequiredArgsConstructor;
import org.springframework.security.oauth2.client.oidc.userinfo.OidcUserRequest;
import org.springframework.security.oauth2.client.oidc.userinfo.OidcUserService;
import org.springframework.security.oauth2.client.registration.ClientRegistration;
import org.springframework.security.oauth2.client.userinfo.DefaultOAuth2UserService;
import org.springframework.security.oauth2.client.userinfo.OAuth2UserRequest;
import org.springframework.security.oauth2.core.oidc.OidcUserInfo;
import org.springframework.security.oauth2.core.oidc.user.DefaultOidcUser;
import org.springframework.security.oauth2.core.oidc.user.OidcUser;
import org.springframework.security.oauth2.core.user.DefaultOAuth2User;
import org.springframework.security.oauth2.core.user.OAuth2User;
import org.springframework.stereotype.Component;

/** Turns whoever the provider vouches for into a principal named after their account. */
@Component
@RequiredArgsConstructor
class ProviderSignIn {

	private static final String ACCOUNT = "gemumasuta_account";

	private final SignIn signIn;
	private final GuestList guests;
	private final DefaultOAuth2UserService oauth2Users = new DefaultOAuth2UserService();
	private final OidcUserService oidcUsers = new OidcUserService();

	OAuth2User loadOAuth2User(OAuth2UserRequest request) {
		var user = oauth2Users.loadUser(request);
		return new DefaultOAuth2User(user.getAuthorities(), accountOf(user, request.getClientRegistration()), ACCOUNT);
	}

	OidcUser loadOidcUser(OidcUserRequest request) {
		var user = oidcUsers.loadUser(request);
		var account = new OidcUserInfo(accountOf(user, request.getClientRegistration()));
		return new DefaultOidcUser(user.getAuthorities(), user.getIdToken(), account, ACCOUNT);
	}

	private Map<String, Object> accountOf(OAuth2User user, ClientRegistration provider) {
		guests.check(user);
		var identity = new ExternalIdentity(provider.getRegistrationId(), user.getName());
		return Map.of(ACCOUNT, signIn.with(identity, profileOf(user)).id().value().toString());
	}

	private static Account.Profile profileOf(OAuth2User user) {
		String name = user.getAttribute("name");
		String login = user.getAttribute("login");
		return new Account.Profile(name == null || name.isBlank() ? login : name, user.getAttribute("email"));
	}
}
