package ch.gdevxy.gemumasuta.identity.adapter.out.persistence;

import ch.gdevxy.gemumasuta.identity.application.IssuedValue;
import ch.gdevxy.gemumasuta.identity.domain.Connection;
import ch.gdevxy.gemumasuta.identity.domain.Connections;
import ch.gdevxy.gemumasuta.identity.domain.Question;
import ch.gdevxy.gemumasuta.shared.GmId;
import java.net.URI;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.time.OffsetDateTime;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;
import org.springframework.transaction.annotation.Transactional;

/** A row without access is still a question, not a connection. */
@Repository
@RequiredArgsConstructor
class JdbcConnections implements Connections {

	private static final String SELECT = """
			SELECT c.id, c.account_id, r.name, c.redirect_uri, c.books, c.created_at, c.last_used_at
			FROM identity.connection c JOIN identity.assistant_registration r ON r.id = c.registration_id
			""";

	private final JdbcClient jdbc;

	@Override
	public List<Connection> of(GmId gm) {
		return jdbc.sql(SELECT + "WHERE c.account_id = :gm AND c.access_hash IS NOT NULL AND c.refresh_expires_at > now() ORDER BY c.created_at DESC, c.id")
				.param("gm", gm.value())
				.query(JdbcConnections::connection)
				.list();
	}

	@Override
	public Optional<Question> question(GmId gm, String state) {
		if (!IssuedValue.isPossible(state)) {
			return Optional.empty();
		}
		return jdbc.sql(SELECT + "WHERE c.account_id = :gm AND c.state = :state")
				.param("gm", gm.value())
				.param("state", state)
				.query((row, _) -> new Question(row.getString("name"), host(row)))
				.optional();
	}

	@Override
	public Optional<Connection> using(String accessToken) {
		var hash = TokenHash.of(accessToken);
		jdbc.sql("""
				UPDATE identity.connection SET last_used_at = now()
				WHERE access_hash = :hash AND access_expires_at > now() AND last_used_at < now() - INTERVAL '1 minute'
				""")
				.param("hash", hash)
				.update();
		return jdbc.sql(SELECT + "WHERE c.access_hash = :hash AND c.access_expires_at > now()")
				.param("hash", hash)
				.query(JdbcConnections::connection)
				.optional();
	}

	@Override
	public void answerBooks(GmId gm, String state, boolean books) {
		jdbc.sql("UPDATE identity.connection SET books = :books WHERE account_id = :gm AND state = :state")
				.param("books", books).param("gm", gm.value()).param("state", state).update();
	}

	@Override
	@Transactional
	public Optional<Connection> allowBooks(GmId gm, UUID connection, boolean books) {
		jdbc.sql("UPDATE identity.connection SET books = :books WHERE id = :id AND account_id = :gm AND access_hash IS NOT NULL")
				.param("books", books).param("id", connection).param("gm", gm.value()).update();
		return of(gm).stream().filter(one -> one.id().equals(connection)).findFirst();
	}

	@Override
	public boolean end(GmId gm, UUID connection) {
		return jdbc.sql("DELETE FROM identity.connection WHERE id = :id AND account_id = :gm AND access_hash IS NOT NULL")
				.param("id", connection)
				.param("gm", gm.value())
				.update() > 0;
	}

	@Override
	public void endAll(GmId gm) {
		jdbc.sql("DELETE FROM identity.connection WHERE account_id = :gm").param("gm", gm.value()).update();
	}

	@Override
	@Transactional
	public void cleanUp() {
		jdbc.sql("""
				DELETE FROM identity.connection
				WHERE refresh_expires_at < now() OR access_hash IS NULL AND created_at < now() - INTERVAL '1 day'
				""").update();
		jdbc.sql("DELETE FROM identity.spent_refresh_token WHERE expires_at < now()").update();
	}

	private static Connection connection(ResultSet row, int index) throws SQLException {
		return new Connection(row.getObject("id", UUID.class), new GmId(row.getObject("account_id", UUID.class)), row.getString("name"),
				host(row), row.getBoolean("books"),
				row.getObject("created_at", OffsetDateTime.class).toInstant(), row.getObject("last_used_at", OffsetDateTime.class).toInstant());
	}

	private static String host(ResultSet row) throws SQLException {
		return URI.create(row.getString("redirect_uri")).getHost();
	}
}
