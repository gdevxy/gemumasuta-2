package ch.gdevxy.gemumasuta.identity.adapter.in.web;

import ch.gdevxy.gemumasuta.identity.application.WaysToSignIn;
import ch.gdevxy.gemumasuta.identity.domain.WayToSignIn;
import ch.gdevxy.gemumasuta.shared.GmId;
import ch.gdevxy.gemumasuta.shared.NotFoundException;
import jakarta.servlet.http.HttpServletRequest;
import java.time.Instant;
import java.util.List;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

/** The ways to sign in of a game master. The local one is not theirs to change. */
@RestController
@RequestMapping("/api/me/sign-ins")
@RequiredArgsConstructor
class SignInController {

	private final WaysToSignIn ways;
	private final SignInProviders providers;
	private final ConnectRequests requests;

	@GetMapping
	List<ConnectedSignIn> all(GmId gm) {
		return ways.of(gm).stream().filter(way -> !way.isAt(LocalSignInController.LOCAL)).map(ConnectedSignIn::of).toList();
	}

	@PostMapping("/{provider}")
	@ResponseStatus(HttpStatus.NO_CONTENT)
	void aboutToConnect(GmId gm, @PathVariable String provider, HttpServletRequest request) {
		if (!providers.names().contains(provider)) {
			throw new NotFoundException("Way to sign in");
		}
		requests.note(request, gm, provider);
	}

	@DeleteMapping("/{provider}")
	@ResponseStatus(HttpStatus.NO_CONTENT)
	void remove(GmId gm, @PathVariable String provider) {
		if (LocalSignInController.LOCAL.equals(provider)) {
			throw new NotFoundException("Way to sign in");
		}
		ways.remove(gm, provider);
	}

	record ConnectedSignIn(String provider, String name, String email, Instant since, UUID picture) {

		static ConnectedSignIn of(WayToSignIn way) {
			return new ConnectedSignIn(way.identity().provider(), way.profile().name(), way.profile().email(), way.since(), way.picture());
		}
	}
}
