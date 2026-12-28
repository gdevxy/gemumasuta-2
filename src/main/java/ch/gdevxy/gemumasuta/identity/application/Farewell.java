package ch.gdevxy.gemumasuta.identity.application;

import ch.gdevxy.gemumasuta.identity.domain.Accounts;
import ch.gdevxy.gemumasuta.shared.AccountRemoved;
import ch.gdevxy.gemumasuta.shared.GmId;
import java.time.Duration;
import java.time.Instant;
import lombok.RequiredArgsConstructor;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Removes an account with everything in it. The other contexts remove their part when they hear about it. */
@Service
@Transactional
@RequiredArgsConstructor
public class Farewell {

	private static final Duration LONGER_THAN_ANY_REQUEST = Duration.ofHours(1);

	private final Accounts accounts;
	private final ApplicationEventPublisher events;

	/** Whoever asks twice at the same moment gets the same answer. */
	public void close(GmId gm) {
		if (accounts.remove(gm)) {
			accounts.rememberRemoved(gm, Instant.now());
			events.publishEvent(new AccountRemoved(gm));
		}
		accounts.signOut(gm);
	}

	/**
	 * Announces it once more, for what a request that was running at that moment still stored.
	 * Somebody who was just signing in could go on until now, so their account has another round.
	 */
	public void sweep(Instant now) {
		for (var gm : accounts.forgetRemovedBefore(now.minus(LONGER_THAN_ANY_REQUEST))) {
			if (accounts.signOut(gm)) {
				accounts.rememberRemoved(gm, now);
			}
			events.publishEvent(new AccountRemoved(gm));
		}
	}
}
