package ch.gdevxy.gemumasuta.identity.adapter.in.web;

import ch.gdevxy.gemumasuta.identity.application.SignIn;
import ch.gdevxy.gemumasuta.identity.domain.Account;
import ch.gdevxy.gemumasuta.identity.domain.ExternalIdentity;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.net.InetAddress;
import java.net.UnknownHostException;
import java.util.List;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.web.context.HttpSessionSecurityContextRepository;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RestController;

/** Signs anyone in as one fixed game master, so it exists only where the setting asks for it. */
@RestController
@ConditionalOnProperty(name = "gemumasuta.identity.local-sign-in", havingValue = "true")
class LocalSignInController {

	static final String PATH = "/api/sign-in/local";

	static final String LOCAL = "local";

	private static final ExternalIdentity LOCAL_GM = new ExternalIdentity(LOCAL, "local");

	private final SignIn signIn;
	private final HttpSessionSecurityContextRepository sessions = new HttpSessionSecurityContextRepository();

	LocalSignInController(SignIn signIn, @Value("${server.address:}") String serverAddress,
			@Value("${server.servlet.session.cookie.secure:false}") boolean secureCookie) {
		if (secureCookie || !isLoopback(serverAddress)) {
			throw new IllegalStateException("gemumasuta.identity.local-sign-in lets anyone in. It needs server.address to be "
					+ "a loopback address and server.servlet.session.cookie.secure to be false, so never use it in production.");
		}
		this.signIn = signIn;
	}

	private static boolean isLoopback(String address) {
		try {
			return !address.isBlank() && InetAddress.getByName(address).isLoopbackAddress();
		} catch (UnknownHostException e) {
			return false;
		}
	}

	@PostMapping(PATH)
	MeResponse signIn(HttpServletRequest request, HttpServletResponse response) {
		var account = signIn.with(LOCAL_GM, new Account.Profile("Local game master", null));
		var authentication = UsernamePasswordAuthenticationToken.authenticated(account.id().value().toString(), null, List.of());
		preventSessionFixation(request);
		var context = SecurityContextHolder.createEmptyContext();
		context.setAuthentication(authentication);
		SecurityContextHolder.setContext(context);
		sessions.saveContext(context, request, response);
		WebSessions.keepSignedIn(request);
		return MeResponse.of(account);
	}

	private static void preventSessionFixation(HttpServletRequest request) {
		if (request.getSession(false) != null) {
			request.changeSessionId();
		}
	}
}
