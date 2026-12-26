package ch.gdevxy.gemumasuta.identity.adapter.out.persistence;

import ch.gdevxy.gemumasuta.identity.application.AssistantRights;
import ch.gdevxy.gemumasuta.identity.application.IssuedValue;
import ch.gdevxy.gemumasuta.shared.persistence.JsonColumns;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.time.OffsetDateTime;
import java.util.List;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.jspecify.annotations.Nullable;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.security.oauth2.server.authorization.client.RegisteredClient;
import org.springframework.security.oauth2.server.authorization.client.RegisteredClientRepository;
import org.springframework.stereotype.Repository;

@Repository
@RequiredArgsConstructor
class JdbcAssistantRegistrations implements RegisteredClientRepository {

	private static final String SELECT = "SELECT id, client_id, name, redirect_uris, created_at FROM identity.assistant_registration ";

	private final JdbcClient jdbc;
	private final JsonColumns json;

	@Override
	public void save(RegisteredClient assistant) {
		jdbc.sql("INSERT INTO identity.assistant_registration (id, client_id, name, redirect_uris) VALUES (:id, :clientId, :name, :redirectUris)")
				.param("id", UUID.fromString(assistant.getId()))
				.param("clientId", assistant.getClientId())
				.param("name", assistant.getClientName())
				.param("redirectUris", json.write(assistant.getRedirectUris()))
				.update();
	}

	@Override
	public @Nullable RegisteredClient findById(String id) {
		return jdbc.sql(SELECT + "WHERE id = :id").param("id", UUID.fromString(id)).query(this::assistant).optional().orElse(null);
	}

	@Override
	public @Nullable RegisteredClient findByClientId(String clientId) {
		if (!IssuedValue.isPossible(clientId)) {
			return null;
		}
		return jdbc.sql(SELECT + "WHERE client_id = :clientId").param("clientId", clientId).query(this::assistant).optional().orElse(null);
	}

	private RegisteredClient assistant(ResultSet row, int index) throws SQLException {
		return AssistantRights.of(row.getString("id"), row.getString("client_id"), row.getString("name"),
				List.of(json.read(row, "redirect_uris", String[].class)), row.getObject("created_at", OffsetDateTime.class).toInstant());
	}
}
