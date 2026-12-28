package ch.gdevxy.gemumasuta.identity.adapter.in.web;

import ch.gdevxy.gemumasuta.shared.GmId;
import jakarta.servlet.http.HttpServletRequest;
import java.time.Clock;
import java.time.Duration;
import java.util.Optional;
import org.jspecify.annotations.Nullable;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.oauth2.client.web.DefaultOAuth2AuthorizationRequestResolver;
import org.springframework.security.oauth2.client.web.OAuth2AuthorizationRequestResolver;
import org.springframework.security.oauth2.core.endpoint.OAuth2AuthorizationRequest;
import org.springframework.security.oauth2.core.endpoint.OAuth2ParameterNames;
import org.springframework.stereotype.Component;

/**
 * Sends people to a provider. A link with {@code ?connect} connects only what the game master decided on before, in
 * this session. The decision then travels in the stored request, which only the answer with the right state finds.
 */
@Component
class ConnectRequests implements OAuth2AuthorizationRequestResolver {

	private static final String CONNECT = "connect";
	private static final String NOTE = ConnectAttempt.class.getName();
	private static final String STATE_PREFIX = "connect.";
	private static final Duration LONGEST_ATTEMPT = Duration.ofMinutes(10);

	private final OAuth2AuthorizationRequestResolver requests;
	private final Clock clock;

	@Autowired
	ConnectRequests(SignInProviders providers) {
		this(providers, Clock.systemUTC());
	}

	ConnectRequests(SignInProviders providers, Clock clock) {
		this.requests = new DefaultOAuth2AuthorizationRequestResolver(providers);
		this.clock = clock;
	}

	void note(HttpServletRequest request, GmId gm, String provider) {
		request.getSession().setAttribute(NOTE, new ConnectAttempt(gm.value().toString(), provider, clock.instant().plus(LONGEST_ATTEMPT)));
	}

	static void forget(HttpServletRequest request) {
		request.getSession().removeAttribute(NOTE);
	}

	@Override
	public @Nullable OAuth2AuthorizationRequest resolve(HttpServletRequest request) {
		var signIn = requests.resolve(request);
		return signIn == null || !request.getParameterMap().containsKey(CONNECT) ? signIn : connecting(signIn, request);
	}

	@Override
	public @Nullable OAuth2AuthorizationRequest resolve(HttpServletRequest request, String provider) {
		return requests.resolve(request, provider);
	}

	private OAuth2AuthorizationRequest connecting(OAuth2AuthorizationRequest signIn, HttpServletRequest request) {
		var gm = signedIn().orElseThrow(ConnectEnded::signedOut);
		var attempt = takeNote(request);
		if (attempt == null || !attempt.gm().equals(gm) || !attempt.provider().equals(signIn.getAttribute(OAuth2ParameterNames.REGISTRATION_ID)) || isOver(attempt)) {
			throw ConnectEnded.expired();
		}
		return OAuth2AuthorizationRequest.from(signIn)
				.state(STATE_PREFIX + signIn.getState())
				.attributes(attributes -> attributes.put(NOTE, attempt))
				.build();
	}

	private static @Nullable ConnectAttempt takeNote(HttpServletRequest request) {
		var attempt = (ConnectAttempt) request.getSession().getAttribute(NOTE);
		forget(request);
		return attempt;
	}

	static @Nullable ConnectAttempt attemptIn(OAuth2AuthorizationRequest request) {
		return request.getAttribute(NOTE);
	}

	boolean isOver(ConnectAttempt attempt) {
		return !clock.instant().isBefore(attempt.until());
	}

	/** Also true for one that was used or forgotten. Anybody can write such an address, so it only decides who hears about it and where. */
	static boolean isAnswered(HttpServletRequest request) {
		var state = request.getParameter(OAuth2ParameterNames.STATE);
		return state != null && state.startsWith(STATE_PREFIX);
	}

	static Optional<String> signedIn() {
		return Optional.ofNullable(SecurityContextHolder.getContext().getAuthentication()).map(Authentication::getName);
	}
}
