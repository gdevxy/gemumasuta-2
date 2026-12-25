package ch.gdevxy.gemumasuta.identity.adapter.out.persistence;

import ch.gdevxy.gemumasuta.identity.domain.Account;
import ch.gdevxy.gemumasuta.identity.domain.Accounts;
import ch.gdevxy.gemumasuta.identity.domain.ExternalIdentity;
import ch.gdevxy.gemumasuta.shared.GmId;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

@Repository
@RequiredArgsConstructor
class JdbcAccounts implements Accounts {

	private final JdbcClient jdbc;

	@Override
	public Optional<Account> find(GmId id) {
		return jdbc.sql("SELECT id, name, email FROM identity.account WHERE id = :id")
				.param("id", id.value())
				.query(JdbcAccounts::account)
				.optional();
	}

	@Override
	public List<Account> all() {
		return jdbc.sql("SELECT id, name, email FROM identity.account").query(JdbcAccounts::account).list();
	}

	@Override
	public Optional<Account> findAndLock(ExternalIdentity identity) {
		jdbc.sql("SELECT pg_advisory_xact_lock(hashtextextended(:provider || ':' || :subject, 0))::text")
				.param("provider", identity.provider())
				.param("subject", identity.subject())
				.query(String.class)
				.list();
		return jdbc.sql("""
				SELECT a.id, a.name, a.email
				FROM identity.account a JOIN identity.external_identity e ON e.account_id = a.id
				WHERE e.provider = :provider AND e.subject = :subject
				""")
				.param("provider", identity.provider())
				.param("subject", identity.subject())
				.query(JdbcAccounts::account)
				.optional();
	}

	@Override
	public void add(Account account, ExternalIdentity identity) {
		jdbc.sql("INSERT INTO identity.account (id, name, email) VALUES (:id, :name, :email)")
				.param("id", account.id().value())
				.param("name", account.profile().name())
				.param("email", account.profile().email())
				.update();
		jdbc.sql("INSERT INTO identity.external_identity (provider, subject, account_id) VALUES (:provider, :subject, :account)")
				.param("provider", identity.provider())
				.param("subject", identity.subject())
				.param("account", account.id().value())
				.update();
	}

	@Override
	public void update(Account account) {
		jdbc.sql("UPDATE identity.account SET name = :name, email = :email WHERE id = :id")
				.param("id", account.id().value())
				.param("name", account.profile().name())
				.param("email", account.profile().email())
				.update();
	}

	private static Account account(ResultSet row, int index) throws SQLException {
		var profile = new Account.Profile(row.getString("name"), row.getString("email"));
		return new Account(new GmId(row.getObject("id", UUID.class)), profile);
	}
}
