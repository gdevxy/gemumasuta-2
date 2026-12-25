package ch.gdevxy.gemumasuta.identity.adapter.in.web;

import java.util.Locale;
import java.util.Set;
import java.util.stream.Collectors;
import org.springframework.security.oauth2.core.OAuth2AuthenticationException;
import org.springframework.security.oauth2.core.OAuth2Error;
import org.springframework.security.oauth2.core.oidc.StandardClaimNames;
import org.springframework.security.oauth2.core.user.OAuth2User;
import org.springframework.stereotype.Component;

/** Every account may ask for paid help from the AI, so only invited people get one. */
@Component
class GuestList {

	static final String NOT_INVITED = "not_invited";
	private static final String EVERYBODY = "*";

	private final Set<String> invited;

	GuestList(IdentitySettings settings) {
		this.invited = settings.invited().stream().map(GuestList::normalised).filter(email -> !email.isEmpty()).collect(Collectors.toSet());
	}

	void check(OAuth2User user) {
		if (!invited.contains(EVERYBODY) && !isInvited(user)) {
			throw new OAuth2AuthenticationException(new OAuth2Error(NOT_INVITED));
		}
	}

	private boolean isInvited(OAuth2User user) {
		String email = user.getAttribute(StandardClaimNames.EMAIL);
		return email != null && !Boolean.FALSE.equals(user.getAttribute(StandardClaimNames.EMAIL_VERIFIED)) && invited.contains(normalised(email));
	}

	private static String normalised(String email) {
		return email.strip().toLowerCase(Locale.ROOT);
	}
}
