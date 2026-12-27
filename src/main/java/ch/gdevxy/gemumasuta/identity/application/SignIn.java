package ch.gdevxy.gemumasuta.identity.application;

import ch.gdevxy.gemumasuta.identity.domain.Account;
import ch.gdevxy.gemumasuta.identity.domain.Accounts;
import ch.gdevxy.gemumasuta.identity.domain.ExternalIdentity;
import ch.gdevxy.gemumasuta.identity.domain.Vignette;
import ch.gdevxy.gemumasuta.shared.GmId;
import ch.gdevxy.gemumasuta.shared.Language;
import ch.gdevxy.gemumasuta.shared.NotFoundException;
import java.util.List;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@RequiredArgsConstructor
public class SignIn {

	private final Accounts accounts;

	/** Opens an account the first time, and afterwards keeps its profile in step with the provider. */
	@Transactional
	public Account with(ExternalIdentity identity, Account.Profile profile) {
		return accounts.findAndLock(identity)
				.map(known -> refresh(known, profile))
				.orElseGet(() -> open(identity, profile));
	}

	@Transactional(readOnly = true)
	public Account account(GmId gm) {
		return accounts.find(gm).orElseThrow(() -> new NotFoundException("Account"));
	}

	/** @param language null keeps the one there is */
	@Transactional
	public Account change(GmId gm, String name, Vignette vignette, Language language) {
		var account = account(gm).lookingLike(name, vignette);
		accounts.changeLook(gm, account.look());
		if (language == null) {
			return account;
		}
		accounts.changeLanguage(gm, language);
		return account.playingIn(language);
	}

	@Transactional(readOnly = true)
	public List<Account> accounts() {
		return accounts.all();
	}

	private Account refresh(Account known, Account.Profile profile) {
		if (known.profile().equals(profile)) {
			return known;
		}
		var refreshed = new Account(known.id(), profile, known.look(), known.language());
		accounts.update(refreshed);
		return refreshed;
	}

	private Account open(ExternalIdentity identity, Account.Profile profile) {
		var account = new Account(new GmId(UUID.randomUUID()), profile, Account.Look.NONE, null);
		accounts.add(account, identity);
		return account;
	}
}
