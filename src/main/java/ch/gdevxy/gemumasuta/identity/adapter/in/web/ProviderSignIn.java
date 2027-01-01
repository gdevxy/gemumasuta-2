package ch.gdevxy.gemumasuta.identity.adapter.in.web;

import ch.gdevxy.gemumasuta.identity.application.PicturesOfWays;
import ch.gdevxy.gemumasuta.identity.application.SignIn;
import ch.gdevxy.gemumasuta.identity.application.WaysToSignIn;
import ch.gdevxy.gemumasuta.identity.domain.Account;
import ch.gdevxy.gemumasuta.identity.domain.ExternalIdentity;
import ch.gdevxy.gemumasuta.shared.GmId;
import java.net.URI;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.springframework.security.oauth2.client.authentication.OAuth2AuthenticationToken;
import org.springframework.security.oauth2.client.authentication.OAuth2LoginAuthenticationToken;
import org.springframework.security.oauth2.core.user.DefaultOAuth2User;
import org.springframework.stereotype.Component;

/** Turns whoever the provider vouches for into a principal named after their account, or connects them to the account that asked for it. */
@Component
@RequiredArgsConstructor
class ProviderSignIn {

	private static final String ACCOUNT = "gemumasuta_account";

	private final SignIn signIn;
	private final WaysToSignIn ways;
	private final PicturesOfWays pictures;
	private final ConnectRequests requests;

	/** The session keeps the result, so nothing else of what the provider said goes into it. */
	OAuth2AuthenticationToken signIn(OAuth2LoginAuthenticationToken answer) {
		var user = answer.getPrincipal();
		var provider = SignInProvider.of(answer.getClientRegistration());
		var profile = provider.profileOf(user);
		var identity = new ExternalIdentity(answer.getClientRegistration().getRegistrationId(), user.getName());
		var attempt = ConnectRequests.attemptIn(answer.getAuthorizationExchange().getAuthorizationRequest());
		if (attempt != null) {
			throw connect(attempt, identity, profile, provider.pictureOf(user));
		}
		var account = signIn.with(identity, profile).id().value().toString();
		pictures.bringAlong(identity, provider.pictureOf(user));
		return new OAuth2AuthenticationToken(new DefaultOAuth2User(List.of(), Map.of(ACCOUNT, account), ACCOUNT), List.of(), identity.provider());
	}

	private ConnectEnded connect(ConnectAttempt attempt, ExternalIdentity identity, Account.Profile profile, Optional<URI> picture) {
		var gm = ConnectRequests.signedIn();
		if (gm.isEmpty()) {
			return ConnectEnded.signedOut();
		}
		if (!gm.get().equals(attempt.gm())) {
			return ConnectEnded.failed();
		}
		if (requests.isOver(attempt)) {
			return ConnectEnded.expired();
		}
		return switch (ways.connect(new GmId(UUID.fromString(attempt.gm())), identity, profile)) {
			case CONNECTED -> {
				pictures.bringAlong(identity, picture);
				yield ConnectEnded.connected(identity.provider());
			}
			case SOMEBODY_ELSES -> ConnectEnded.taken(identity.provider());
			case ANOTHER_OF_THIS_KIND -> ConnectEnded.failed();
			case NO_ACCOUNT -> ConnectEnded.signedOut();
		};
	}
}
