package ch.gdevxy.gemumasuta.provider.adapter.out.persistence;

import ch.gdevxy.gemumasuta.provider.AiProvider;
import ch.gdevxy.gemumasuta.provider.Job;
import ch.gdevxy.gemumasuta.provider.domain.ApiKey;
import ch.gdevxy.gemumasuta.provider.domain.KeyRing;
import ch.gdevxy.gemumasuta.provider.domain.KeyRings;
import ch.gdevxy.gemumasuta.shared.GmId;
import java.util.EnumMap;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.SequencedMap;
import lombok.RequiredArgsConstructor;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;
import org.springframework.transaction.annotation.Transactional;

@Repository
@RequiredArgsConstructor
class JdbcKeyRings implements KeyRings {

	private final JdbcClient jdbc;
	private final Seal seal;

	@Override
	@Transactional(readOnly = true)
	public KeyRing of(GmId gm) {
		return new KeyRing(keys(gm), wishes(gm));
	}

	private SequencedMap<AiProvider, ApiKey> keys(GmId gm) {
		var keys = new LinkedHashMap<AiProvider, ApiKey>();
		jdbc.sql("SELECT provider, sealed FROM provider.api_key WHERE gm_id = :gm ORDER BY added_at, provider")
				.param("gm", gm.value())
				.query(row -> {
					var provider = AiProvider.valueOf(row.getString("provider"));
					seal.open(gm, provider, row.getBytes("sealed")).ifPresent(key -> keys.put(provider, key));
				});
		return keys;
	}

	private Map<Job, AiProvider> wishes(GmId gm) {
		var wishes = new EnumMap<Job, AiProvider>(Job.class);
		jdbc.sql("SELECT job, provider FROM provider.wish WHERE gm_id = :gm")
				.param("gm", gm.value())
				.query(row -> {
					wishes.put(Job.valueOf(row.getString("job")), AiProvider.valueOf(row.getString("provider")));
				});
		return wishes;
	}

	@Override
	public void put(GmId gm, AiProvider provider, ApiKey key) {
		jdbc.sql("""
				INSERT INTO provider.api_key (gm_id, provider, sealed) VALUES (:gm, :provider, :sealed)
				ON CONFLICT (gm_id, provider) DO UPDATE SET sealed = excluded.sealed
				""")
				.param("gm", gm.value())
				.param("provider", provider.name())
				.param("sealed", seal.close(gm, provider, key))
				.update();
	}

	@Override
	@Transactional
	public void remove(GmId gm, AiProvider provider) {
		delete("DELETE FROM provider.api_key WHERE gm_id = :gm AND provider = :provider", gm, provider);
		delete("DELETE FROM provider.wish WHERE gm_id = :gm AND provider = :provider", gm, provider);
	}

	@Override
	@Transactional
	public void removeAll(GmId gm) {
		jdbc.sql("DELETE FROM provider.api_key WHERE gm_id = :gm").param("gm", gm.value()).update();
		jdbc.sql("DELETE FROM provider.wish WHERE gm_id = :gm").param("gm", gm.value()).update();
	}

	private void delete(String sql, GmId gm, AiProvider provider) {
		jdbc.sql(sql).param("gm", gm.value()).param("provider", provider.name()).update();
	}

	/** Holds on to the key until the wish is stored, so that a removal at the same moment sees both or comes first. */
	@Override
	@Transactional
	public void wish(GmId gm, Map<Job, AiProvider> wishes) {
		wishes.forEach((job, provider) -> jdbc.sql("""
				INSERT INTO provider.wish (gm_id, job, provider)
				SELECT gm_id, :job, provider FROM provider.api_key WHERE gm_id = :gm AND provider = :provider FOR SHARE
				ON CONFLICT (gm_id, job) DO UPDATE SET provider = excluded.provider
				""")
				.param("gm", gm.value())
				.param("job", job.name())
				.param("provider", provider.name())
				.update());
	}
}
