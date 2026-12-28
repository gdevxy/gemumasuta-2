package ch.gdevxy.gemumasuta.identity.application;

import ch.gdevxy.gemumasuta.identity.domain.Account;
import ch.gdevxy.gemumasuta.identity.domain.Accounts;
import ch.gdevxy.gemumasuta.identity.domain.ExternalIdentity;
import ch.gdevxy.gemumasuta.identity.domain.WayToSignIn;
import ch.gdevxy.gemumasuta.shared.GmId;
import ch.gdevxy.gemumasuta.shared.InvalidInputException;
import java.util.List;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** One account can have several, at most one of each provider and always at least one. Its name follows the oldest. */
@Service
@Transactional
@RequiredArgsConstructor
public class WaysToSignIn {

	public enum Outcome { CONNECTED, SOMEBODY_ELSES, ANOTHER_OF_THIS_KIND, NO_ACCOUNT }

	private final Accounts accounts;

	/** Oldest first. */
	@Transactional(readOnly = true)
	public List<WayToSignIn> of(GmId gm) {
		return accounts.waysToSignIn(gm);
	}

	/** Only for a game master who asked for it. Nothing changes unless it answers {@link Outcome#CONNECTED}. */
	public Outcome connect(GmId gm, ExternalIdentity identity, Account.Profile profile) {
		var owner = accounts.findAndLock(identity);
		if (owner.isPresent()) {
			return owner.get().id().equals(gm) ? Outcome.CONNECTED : Outcome.SOMEBODY_ELSES;
		}
		if (!accounts.lock(gm)) {
			return Outcome.NO_ACCOUNT;
		}
		if (accounts.waysToSignIn(gm).stream().anyMatch(way -> way.isAt(identity.provider()))) {
			return Outcome.ANOTHER_OF_THIS_KIND;
		}
		accounts.connect(gm, identity, profile);
		return Outcome.CONNECTED;
	}

	/** Whoever asks twice gets the same answer. */
	public void remove(GmId gm, String provider) {
		accounts.lock(gm);
		var ways = accounts.waysToSignIn(gm);
		var left = ways.stream().filter(way -> !way.isAt(provider)).toList();
		if (left.size() == ways.size()) {
			return;
		}
		if (left.isEmpty()) {
			throw new InvalidInputException("This is your only way to sign in. Connect another one before you remove it.");
		}
		accounts.disconnect(gm, provider);
		accounts.update(gm, left.getFirst().profile());
	}
}
