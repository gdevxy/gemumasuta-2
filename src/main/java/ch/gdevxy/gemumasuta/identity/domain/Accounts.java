package ch.gdevxy.gemumasuta.identity.domain;

import ch.gdevxy.gemumasuta.shared.GmId;
import ch.gdevxy.gemumasuta.shared.Language;
import java.time.Instant;
import java.util.List;
import java.util.Optional;

public interface Accounts {

	Optional<Account> find(GmId id);

	List<Account> all();

	/** Lets everybody else who asks for this identity, or changes its account, wait until the transaction ends. */
	Optional<Account> findAndLock(ExternalIdentity identity);

	/** Lets whoever else changes the account wait until the transaction ends. @return false when it is gone */
	boolean lock(GmId id);

	void add(Account account, ExternalIdentity identity);

	/** Stores what the provider says. What somebody chose here stays as it is. */
	void update(GmId id, Account.Profile profile);

	/** Oldest first. */
	List<WayToSignIn> waysToSignIn(GmId id);

	void connect(GmId id, ExternalIdentity identity, Account.Profile profile);

	void update(ExternalIdentity identity, Account.Profile profile);

	void disconnect(GmId id, String provider);

	void changeLook(GmId id, Account.Look look);

	void changeLanguage(GmId id, Language language);

	/** Its ways to sign in and its connections go with it. @return false when it is gone already */
	boolean remove(GmId id);

	/** On every device. @return false when nobody was signed in */
	boolean signOut(GmId id);

	void rememberRemoved(GmId id, Instant moment);

	/** @return the ones that are forgotten now */
	List<GmId> forgetRemovedBefore(Instant moment);
}
