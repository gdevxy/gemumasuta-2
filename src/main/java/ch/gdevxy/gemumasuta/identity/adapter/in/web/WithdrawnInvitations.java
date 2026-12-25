package ch.gdevxy.gemumasuta.identity.adapter.in.web;

import ch.gdevxy.gemumasuta.identity.application.SignIn;
import lombok.RequiredArgsConstructor;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.session.FindByIndexNameSessionRepository;
import org.springframework.stereotype.Component;

/** Changing who is invited restarts the application, and that signs out whoever is not invited any more. */
@Component
@RequiredArgsConstructor
class WithdrawnInvitations implements ApplicationRunner {

	private final SignIn signIn;
	private final GuestList guests;
	private final FindByIndexNameSessionRepository<?> sessions;

	@Override
	public void run(ApplicationArguments arguments) {
		signIn.accounts().stream()
				.filter(account -> !guests.invites(account.profile().email()))
				.flatMap(account -> sessions.findByPrincipalName(account.id().value().toString()).keySet().stream())
				.forEach(sessions::deleteById);
	}
}
