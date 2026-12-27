package ch.gdevxy.gemumasuta.identity.domain;

import ch.gdevxy.gemumasuta.shared.GmId;
import java.util.List;
import java.util.Optional;

public interface Accounts {

	Optional<Account> find(GmId id);

	List<Account> all();

	/** Lets simultaneous sign-ins of the same identity wait for each other until the transaction ends. */
	Optional<Account> findAndLock(ExternalIdentity identity);

	void add(Account account, ExternalIdentity identity);

	/** Stores what the provider says. How somebody wants to be seen stays as it is. */
	void update(Account account);

	void changeLook(GmId id, Account.Look look);
}
