package ch.gdevxy.gemumasuta.identity.adapter.in.web;

import ch.gdevxy.gemumasuta.identity.application.SignIn;
import ch.gdevxy.gemumasuta.shared.GmId;
import java.util.List;
import java.util.Optional;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api")
@RequiredArgsConstructor
class IdentityController {

	private final SignIn signIn;
	private final SignInProviders providers;
	private final Optional<LocalSignInController> localSignIn;

	@GetMapping("/me")
	MeResponse me(GmId gm) {
		return MeResponse.of(signIn.account(gm));
	}

	@GetMapping("/sign-in-options")
	SignInOptions options() {
		return new SignInOptions(providers.names(), localSignIn.isPresent());
	}

	record SignInOptions(List<String> providers, boolean local) {
	}
}
