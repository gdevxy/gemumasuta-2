package ch.gdevxy.gemumasuta.identity.adapter.in.web;

import org.springframework.security.core.AuthenticationException;

/**
 * An attempt to connect never signs anybody in, also when it worked. So it ends the way a refused sign-in does,
 * which leaves the session as it is.
 */
final class ConnectEnded extends AuthenticationException {

	private final String page;

	private ConnectEnded(String page) {
		super("An attempt to connect ended on " + page);
		this.page = page;
	}

	static ConnectEnded connected(String provider) {
		return new ConnectEnded("/profile?connected=" + provider);
	}

	static ConnectEnded taken(String provider) {
		return new ConnectEnded("/profile?connect=taken&with=" + provider);
	}

	static ConnectEnded expired() {
		return new ConnectEnded("/profile?connect=expired");
	}

	static ConnectEnded failed() {
		return new ConnectEnded("/profile?connect=failed");
	}

	static ConnectEnded signedOut() {
		return new ConnectEnded(SignInFailure.SIGN_IN_PAGE);
	}

	String page() {
		return page;
	}
}
