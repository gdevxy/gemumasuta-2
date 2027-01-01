package ch.gdevxy.gemumasuta.identity.application;

import ch.gdevxy.gemumasuta.identity.domain.Account;
import ch.gdevxy.gemumasuta.identity.domain.Accounts;
import ch.gdevxy.gemumasuta.identity.domain.ExternalIdentity;
import ch.gdevxy.gemumasuta.identity.domain.Vignette;
import ch.gdevxy.gemumasuta.shared.GmId;
import ch.gdevxy.gemumasuta.shared.InvalidInputException;
import ch.gdevxy.gemumasuta.shared.Language;
import ch.gdevxy.gemumasuta.shared.NotFoundException;
import java.util.Optional;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@RequiredArgsConstructor
public class SignIn {

	private final Accounts accounts;

	/** Opens an account the first time, and afterwards keeps what is shown for it in step with the provider. */
	@Transactional
	public Account with(ExternalIdentity identity, Account.Profile profile) {
		return accounts.findAndLock(identity)
				.map(known -> refresh(known, identity, profile))
				.orElseGet(() -> open(identity, profile));
	}

	@Transactional(readOnly = true)
	public Optional<Account> find(GmId gm) {
		return accounts.find(gm);
	}

	@Transactional(readOnly = true)
	public Account account(GmId gm) {
		return find(gm).orElseThrow(() -> new NotFoundException("Account"));
	}

	/**
	 * @param language null keeps the one there is
	 * @param picture the provider it is from, empty for the initials, null keeps what is shown
	 */
	@Transactional
	public Account change(GmId gm, String name, Vignette vignette, Language language, String picture) {
		accounts.changeLook(gm, account(gm).lookingLike(name, vignette).look());
		if (language != null) {
			accounts.changeLanguage(gm, language);
		}
		if (picture != null) {
			show(gm, picture);
		}
		return account(gm);
	}

	private void show(GmId gm, String picture) {
		if (picture.isEmpty()) {
			accounts.showInitials(gm);
		} else if (!accounts.showPicture(gm, picture)) {
			throw new InvalidInputException("This picture is not there any more. Choose another one.");
		}
	}

	private Account refresh(Account known, ExternalIdentity identity, Account.Profile profile) {
		accounts.update(identity, profile);
		var isOldest = accounts.waysToSignIn(known.id()).stream().findFirst().filter(way -> way.identity().equals(identity)).isPresent();
		if (!isOldest || known.profile().equals(profile)) {
			return known;
		}
		accounts.update(known.id(), profile);
		return new Account(known.id(), profile, known.look(), known.language());
	}

	private Account open(ExternalIdentity identity, Account.Profile profile) {
		var account = new Account(new GmId(UUID.randomUUID()), profile, Account.Look.NONE, null);
		accounts.add(account, identity);
		return account;
	}
}
