package ch.gdevxy.gemumasuta.identity.adapter.in.web;

import ch.gdevxy.gemumasuta.identity.application.SignIn;
import ch.gdevxy.gemumasuta.identity.domain.Account;
import ch.gdevxy.gemumasuta.identity.domain.Vignette;
import ch.gdevxy.gemumasuta.shared.GmId;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.util.List;
import java.util.Optional;
import lombok.RequiredArgsConstructor;
import org.springframework.session.web.http.CookieSerializer;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api")
@RequiredArgsConstructor
class IdentityController {

	private final SignIn signIn;
	private final SignInProviders providers;
	private final CookieSerializer cookies;
	private final Optional<LocalSignInController> localSignIn;

	@GetMapping("/me")
	MeResponse me(GmId gm, HttpServletRequest request, HttpServletResponse response) {
		var account = signIn.account(gm);
		WebSessions.renewCookie(cookies, request, response);
		return MeResponse.of(account);
	}

	@PutMapping("/me")
	MeResponse changeLook(GmId gm, @RequestBody Look look) {
		return MeResponse.of(signIn.changeLook(gm, look.name(), look.vignette()));
	}

	@GetMapping("/sign-in-options")
	SignInOptions options() {
		return new SignInOptions(providers.names(), localSignIn.isPresent());
	}

	record Look(String name, Vignette vignette) {
	}

	record SignInOptions(List<String> providers, boolean local) {
	}
}
