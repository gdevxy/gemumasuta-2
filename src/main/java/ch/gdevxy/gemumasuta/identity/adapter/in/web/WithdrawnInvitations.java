package ch.gdevxy.gemumasuta.identity.adapter.in.web;

import ch.gdevxy.gemumasuta.identity.application.SignIn;
import ch.gdevxy.gemumasuta.identity.domain.Connections;
import lombok.RequiredArgsConstructor;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.session.FindByIndexNameSessionRepository;
import org.springframework.stereotype.Component;

/** Changing who is invited restarts the application. Whoever is not invited any more is signed out, and so are their assistants. */
@Component
@RequiredArgsConstructor
class WithdrawnInvitations implements ApplicationRunner {

	private final SignIn signIn;
	private final GuestList guests;
	private final FindByIndexNameSessionRepository<?> sessions;
	private final Connections connections;

	@Override
	public void run(ApplicationArguments arguments) {
		signIn.accounts().stream()
				.filter(account -> !guests.invites(account.profile().email()))
				.forEach(account -> {
					sessions.findByPrincipalName(account.id().value().toString()).keySet().forEach(sessions::deleteById);
					connections.endAll(account.id());
				});
	}
}
