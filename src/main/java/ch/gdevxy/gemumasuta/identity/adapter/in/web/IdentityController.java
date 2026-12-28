package ch.gdevxy.gemumasuta.identity.adapter.in.web;

import ch.gdevxy.gemumasuta.identity.application.Farewell;
import ch.gdevxy.gemumasuta.identity.application.SignIn;
import ch.gdevxy.gemumasuta.identity.domain.Account;
import ch.gdevxy.gemumasuta.identity.domain.Vignette;
import ch.gdevxy.gemumasuta.shared.GmId;
import ch.gdevxy.gemumasuta.shared.Language;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.util.List;
import java.util.Optional;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.security.authentication.AuthenticationCredentialsNotFoundException;
import org.springframework.security.core.AuthenticationException;
import org.springframework.session.web.http.CookieSerializer;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api")
@RequiredArgsConstructor
class IdentityController {

	private final SignIn signIn;
	private final Farewell farewell;
	private final SignInProviders providers;
	private final CookieSerializer cookies;
	private final Optional<LocalSignInController> localSignIn;

	@GetMapping("/me")
	MeResponse me(GmId gm, HttpServletRequest request, HttpServletResponse response) {
		var account = signIn.find(gm).orElseThrow(() -> signedOut(request));
		WebSessions.renewCookie(cookies, request, response);
		return MeResponse.of(account);
	}

	/** Somebody was signing in while their account was deleted. */
	private static AuthenticationException signedOut(HttpServletRequest request) {
		endSession(request);
		return new AuthenticationCredentialsNotFoundException("There is no such account any more");
	}

	private static void endSession(HttpServletRequest request) {
		var session = request.getSession(false);
		if (session != null) {
			session.invalidate();
		}
	}

	@PutMapping("/me")
	MeResponse change(GmId gm, @RequestBody Wishes wishes) {
		return MeResponse.of(signIn.change(gm, wishes.name(), wishes.vignette(), wishes.language()));
	}

	@DeleteMapping("/me")
	@ResponseStatus(HttpStatus.NO_CONTENT)
	void leave(GmId gm, HttpServletRequest request) {
		farewell.close(gm);
		endSession(request);
	}

	@GetMapping("/sign-in-options")
	SignInOptions options() {
		return new SignInOptions(providers.names(), localSignIn.isPresent());
	}

	record Wishes(String name, Vignette vignette, Language language) {
	}

	record SignInOptions(List<String> providers, boolean local) {
	}
}
