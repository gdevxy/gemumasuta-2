package ch.gdevxy.gemumasuta.identity.adapter.out.persistence;

import ch.gdevxy.gemumasuta.identity.domain.Account;
import ch.gdevxy.gemumasuta.identity.domain.Accounts;
import ch.gdevxy.gemumasuta.identity.domain.ExternalIdentity;
import ch.gdevxy.gemumasuta.identity.domain.Vignette;
import ch.gdevxy.gemumasuta.identity.domain.WayToSignIn;
import ch.gdevxy.gemumasuta.shared.GmId;
import ch.gdevxy.gemumasuta.shared.Language;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.time.Instant;
import java.time.OffsetDateTime;
import java.time.ZoneOffset;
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
		return jdbc.sql("""
				SELECT a.id, a.name, a.email, a.chosen_name, a.vignette, a.language, p.provider AS picture_from, p.id AS picture
				FROM identity.account a LEFT JOIN identity.sign_in_picture p ON p.account_id = a.id AND p.provider = a.picture
				WHERE a.id = :id
				""")
				.param("id", id.value())
				.query(JdbcAccounts::account)
				.optional();
	}

	@Override
	public Optional<Account> findAndLock(ExternalIdentity identity) {
		jdbc.sql("SELECT pg_advisory_xact_lock(hashtextextended(:provider || ':' || :subject, 0))::text")
				.param("provider", identity.provider())
				.param("subject", identity.subject())
				.query(String.class)
				.list();
		return jdbc.sql("""
				SELECT a.id, a.name, a.email, a.chosen_name, a.vignette, a.language, p.provider AS picture_from, p.id AS picture
				FROM identity.account a JOIN identity.external_identity e ON e.account_id = a.id
					LEFT JOIN identity.sign_in_picture p ON p.account_id = a.id AND p.provider = a.picture
				WHERE e.provider = :provider AND e.subject = :subject
				FOR UPDATE OF a
				""")
				.param("provider", identity.provider())
				.param("subject", identity.subject())
				.query(JdbcAccounts::account)
				.optional();
	}

	@Override
	public boolean lock(GmId id) {
		return jdbc.sql("SELECT id FROM identity.account WHERE id = :id FOR UPDATE").param("id", id.value()).query(UUID.class).optional().isPresent();
	}

	@Override
	public void add(Account account, ExternalIdentity identity) {
		jdbc.sql("INSERT INTO identity.account (id, name, email) VALUES (:id, :name, :email)")
				.param("id", account.id().value())
				.param("name", account.profile().name())
				.param("email", account.profile().email())
				.update();
		connect(account.id(), identity, account.profile());
	}

	@Override
	public void update(GmId id, Account.Profile profile) {
		jdbc.sql("UPDATE identity.account SET name = :name, email = :email WHERE id = :id")
				.param("id", id.value())
				.param("name", profile.name())
				.param("email", profile.email())
				.update();
	}

	@Override
	public List<WayToSignIn> waysToSignIn(GmId id) {
		return jdbc.sql("""
				SELECT e.provider, e.subject, e.connected_at, p.id AS picture,
					COALESCE(e.name, a.name) AS name, CASE WHEN e.name IS NULL THEN a.email ELSE e.email END AS email
				FROM identity.external_identity e JOIN identity.account a ON a.id = e.account_id
					LEFT JOIN identity.sign_in_picture p ON p.account_id = e.account_id AND p.provider = e.provider
				WHERE a.id = :id ORDER BY e.connected_at, e.provider
				""")
				.param("id", id.value())
				.query(JdbcAccounts::way)
				.list();
	}

	@Override
	public void connect(GmId id, ExternalIdentity identity, Account.Profile profile) {
		jdbc.sql("INSERT INTO identity.external_identity (provider, subject, account_id, name, email) VALUES (:provider, :subject, :account, :name, :email)")
				.param("provider", identity.provider())
				.param("subject", identity.subject())
				.param("account", id.value())
				.param("name", profile.name())
				.param("email", profile.email())
				.update();
	}

	@Override
	public void update(ExternalIdentity identity, Account.Profile profile) {
		jdbc.sql("UPDATE identity.external_identity SET name = :name, email = :email WHERE provider = :provider AND subject = :subject")
				.param("provider", identity.provider())
				.param("subject", identity.subject())
				.param("name", profile.name())
				.param("email", profile.email())
				.update();
	}

	@Override
	public void disconnect(GmId id, String provider) {
		jdbc.sql("DELETE FROM identity.external_identity WHERE account_id = :id AND provider = :provider")
				.param("id", id.value())
				.param("provider", provider)
				.update();
	}

	@Override
	public void changeLook(GmId id, Account.Look look) {
		jdbc.sql("UPDATE identity.account SET chosen_name = :name, vignette = :vignette WHERE id = :id")
				.param("id", id.value())
				.param("name", look.name())
				.param("vignette", look.vignette() == null ? null : look.vignette().name())
				.update();
	}

	@Override
	public boolean showPicture(GmId id, String provider) {
		return jdbc.sql("""
				UPDATE identity.account SET picture = :provider
				WHERE id = :id AND EXISTS (SELECT 1 FROM identity.sign_in_picture WHERE account_id = :id AND provider = :provider)
				""")
				.param("id", id.value())
				.param("provider", provider)
				.update() == 1;
	}

	@Override
	public void showInitials(GmId id) {
		jdbc.sql("UPDATE identity.account SET picture = NULL WHERE id = :id").param("id", id.value()).update();
	}

	@Override
	public void changeLanguage(GmId id, Language language) {
		jdbc.sql("UPDATE identity.account SET language = :language WHERE id = :id")
				.param("id", id.value())
				.param("language", language.code())
				.update();
	}

	@Override
	public boolean remove(GmId id) {
		return jdbc.sql("DELETE FROM identity.account WHERE id = :id").param("id", id.value()).update() == 1;
	}

	/** Not through the repository of Spring Session, which has a transaction of its own. */
	@Override
	public boolean signOut(GmId id) {
		return jdbc.sql("DELETE FROM identity.web_session WHERE principal_name = :id").param("id", id.value().toString()).update() > 0;
	}

	@Override
	public void rememberRemoved(GmId id, Instant moment) {
		jdbc.sql("INSERT INTO identity.removed_account (id, removed_at) VALUES (:id, :moment)")
				.param("id", id.value())
				.param("moment", moment.atOffset(ZoneOffset.UTC))
				.update();
	}

	@Override
	public List<GmId> forgetRemovedBefore(Instant moment) {
		return jdbc.sql("DELETE FROM identity.removed_account WHERE removed_at < :moment RETURNING id")
				.param("moment", moment.atOffset(ZoneOffset.UTC))
				.query((row, _) -> new GmId(row.getObject("id", UUID.class)))
				.list();
	}

	private static Account account(ResultSet row, int index) throws SQLException {
		var profile = new Account.Profile(row.getString("name"), row.getString("email"));
		var language = row.getString("language");
		return new Account(new GmId(row.getObject("id", UUID.class)), profile, look(row), language == null ? null : Language.of(language));
	}

	private static WayToSignIn way(ResultSet row, int index) throws SQLException {
		return new WayToSignIn(new ExternalIdentity(row.getString("provider"), row.getString("subject")),
				new Account.Profile(row.getString("name"), row.getString("email")), row.getObject("connected_at", OffsetDateTime.class).toInstant(),
				row.getObject("picture", UUID.class));
	}

	private static Account.Look look(ResultSet row) throws SQLException {
		var vignette = row.getString("vignette");
		var picture = row.getObject("picture", UUID.class);
		return new Account.Look(row.getString("chosen_name"), vignette == null ? null : Vignette.valueOf(vignette),
				picture == null ? null : new Account.Picture(row.getString("picture_from"), picture));
	}
}
