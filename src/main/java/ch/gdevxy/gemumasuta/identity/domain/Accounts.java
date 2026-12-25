package ch.gdevxy.gemumasuta.identity.domain;

import ch.gdevxy.gemumasuta.shared.GmId;
import java.util.Optional;

public interface Accounts {

	Optional<Account> find(GmId id);

	/** Lets simultaneous sign-ins of the same identity wait for each other until the transaction ends. */
	Optional<Account> findAndLock(ExternalIdentity identity);

	void add(Account account, ExternalIdentity identity);

	void update(Account account);
}
