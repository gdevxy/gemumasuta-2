package ch.gdevxy.gemumasuta.identity.adapter.out.persistence;

import ch.gdevxy.gemumasuta.identity.domain.ExternalIdentity;
import ch.gdevxy.gemumasuta.identity.domain.SignInPictures;
import ch.gdevxy.gemumasuta.shared.GmId;
import java.util.Optional;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

@Repository
@RequiredArgsConstructor
class JdbcSignInPictures implements SignInPictures {

	private final JdbcClient jdbc;

	@Override
	public void keep(ExternalIdentity identity, byte[] picture) {
		jdbc.sql("""
				INSERT INTO identity.sign_in_picture AS known (account_id, provider, id, content)
				SELECT account_id, provider, :id, :content FROM identity.external_identity WHERE provider = :provider AND subject = :subject
				ON CONFLICT (account_id, provider) DO UPDATE SET id = excluded.id, content = excluded.content WHERE known.content <> excluded.content
				""")
				.param("id", UUID.randomUUID())
				.param("content", picture)
				.param("provider", identity.provider())
				.param("subject", identity.subject())
				.update();
	}

	@Override
	public void drop(ExternalIdentity identity) {
		jdbc.sql("""
				DELETE FROM identity.sign_in_picture p USING identity.external_identity e
				WHERE p.account_id = e.account_id AND p.provider = e.provider AND e.provider = :provider AND e.subject = :subject
				""")
				.param("provider", identity.provider())
				.param("subject", identity.subject())
				.update();
	}

	@Override
	public Optional<byte[]> find(GmId gm, UUID id) {
		return jdbc.sql("SELECT content FROM identity.sign_in_picture WHERE id = :id AND account_id = :gm")
				.param("id", id)
				.param("gm", gm.value())
				.query((row, _) -> row.getBytes("content"))
				.optional();
	}
}
