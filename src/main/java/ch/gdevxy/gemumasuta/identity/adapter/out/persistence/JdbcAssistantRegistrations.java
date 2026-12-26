package ch.gdevxy.gemumasuta.identity.adapter.out.persistence;

import ch.gdevxy.gemumasuta.identity.application.AssistantRegistrations;
import ch.gdevxy.gemumasuta.identity.application.AssistantRights;
import ch.gdevxy.gemumasuta.identity.domain.AssistantDocument;
import ch.gdevxy.gemumasuta.shared.persistence.JsonColumns;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.time.OffsetDateTime;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.security.oauth2.server.authorization.client.RegisteredClient;
import org.springframework.stereotype.Repository;

@Repository
@RequiredArgsConstructor
class JdbcAssistantRegistrations implements AssistantRegistrations {

	private static final String SELECT = "SELECT id, client_id, name, redirect_uris, created_at FROM identity.assistant_registration ";

	private final JdbcClient jdbc;
	private final JsonColumns json;

	@Override
	public void keep(AssistantDocument document) {
		jdbc.sql("""
				INSERT INTO identity.assistant_registration (id, client_id, name, redirect_uris) VALUES (:id, :clientId, :name, :redirectUris)
				ON CONFLICT (client_id) DO UPDATE SET name = excluded.name, redirect_uris = excluded.redirect_uris
				""")
				.param("id", UUID.randomUUID())
				.param("clientId", document.address())
				.param("name", document.name())
				.param("redirectUris", json.write(document.redirectUris()))
				.update();
	}

	@Override
	public Optional<RegisteredClient> withId(String id) {
		return jdbc.sql(SELECT + "WHERE id = :id").param("id", UUID.fromString(id)).query(this::assistant).optional();
	}

	@Override
	public Optional<RegisteredClient> publishedAt(String address) {
		return jdbc.sql(SELECT + "WHERE client_id = :clientId").param("clientId", address).query(this::assistant).optional();
	}

	private RegisteredClient assistant(ResultSet row, int index) throws SQLException {
		return AssistantRights.of(row.getString("id"), row.getString("client_id"), row.getString("name"),
				List.of(json.read(row, "redirect_uris", String[].class)), row.getObject("created_at", OffsetDateTime.class).toInstant());
	}
}
