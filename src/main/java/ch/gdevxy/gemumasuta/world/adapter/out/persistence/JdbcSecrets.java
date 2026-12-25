package ch.gdevxy.gemumasuta.world.adapter.out.persistence;

import ch.gdevxy.gemumasuta.shared.persistence.JsonColumns;
import ch.gdevxy.gemumasuta.world.domain.Campaign;
import ch.gdevxy.gemumasuta.world.domain.Secret;
import ch.gdevxy.gemumasuta.world.domain.Secrets;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.util.UUID;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

@Repository
class JdbcSecrets extends JdbcBelongings<Secret> implements Secrets {

	JdbcSecrets(JdbcClient jdbc, JsonColumns json) {
		super(jdbc, json, "world.secret");
	}

	@Override
	public void update(Campaign campaign, Secret secret) {
		change(campaign, secret, "content = :content", "").update();
	}

	@Override
	UUID id(Secret secret) {
		return secret.id();
	}

	@Override
	Object stored(Secret secret) {
		return new StoredSecret(secret.text());
	}

	@Override
	Secret read(UUID id, ResultSet row) throws SQLException {
		return new Secret(id, content(row, StoredSecret.class).text());
	}

	private record StoredSecret(String text) {

		StoredSecret {
			text = Missing.asEmpty(text);
		}
	}
}
