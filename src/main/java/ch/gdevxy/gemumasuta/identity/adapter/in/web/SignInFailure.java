package ch.gdevxy.gemumasuta.identity.adapter.in.web;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import lombok.extern.slf4j.Slf4j;
import org.springframework.security.core.AuthenticationException;
import org.springframework.security.oauth2.core.OAuth2AuthenticationException;
import org.springframework.security.web.authentication.AuthenticationFailureHandler;
import org.springframework.security.web.context.HttpSessionSecurityContextRepository;

/** Whoever wanted to connect something returns to their profile, and everybody else to the sign-in page. */
@Slf4j
class SignInFailure implements AuthenticationFailureHandler {

	static final String SIGN_IN_PAGE = "/sign-in?failed";
	private static final String NOBODY_ASKED = "authorization_request_not_found";

	private final HttpSessionSecurityContextRepository sessions = new HttpSessionSecurityContextRepository();

	@Override
	public void onAuthenticationFailure(HttpServletRequest request, HttpServletResponse response, AuthenticationException failure) throws IOException {
		response.sendRedirect(pageAfter(failure, request));
	}

	/** Spring wraps what goes wrong before anybody leaves for the provider. */
	private String pageAfter(AuthenticationException failure, HttpServletRequest request) {
		if ((failure instanceof ConnectEnded ? failure : failure.getCause()) instanceof ConnectEnded ended) {
			return ended.page();
		}
		if (failure.getCause() != null) {
			log.warn("Signing in failed: {}", failure.getCause().getClass().getName());
		}
		if (failure instanceof OAuth2AuthenticationException refusal && GuestList.NOT_INVITED.equals(refusal.getError().getErrorCode())) {
			return "/sign-in?not-invited";
		}
		if (!ConnectRequests.isAnswered(request) || !sessions.containsContext(request)) {
			return SIGN_IN_PAGE;
		}
		return (wasUsedOrForgotten(failure) ? ConnectEnded.expired() : ConnectEnded.failed()).page();
	}

	private static boolean wasUsedOrForgotten(AuthenticationException failure) {
		return failure instanceof OAuth2AuthenticationException refusal && NOBODY_ASKED.equals(refusal.getError().getErrorCode());
	}
}
