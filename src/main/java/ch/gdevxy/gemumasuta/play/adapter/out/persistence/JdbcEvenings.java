package ch.gdevxy.gemumasuta.play.adapter.out.persistence;

import ch.gdevxy.gemumasuta.play.domain.Evening;
import ch.gdevxy.gemumasuta.play.domain.EveningRepository;
import ch.gdevxy.gemumasuta.play.domain.LastPlayed;
import ch.gdevxy.gemumasuta.script.SessionId;
import ch.gdevxy.gemumasuta.shared.GmId;
import ch.gdevxy.gemumasuta.shared.persistence.JsonColumns;
import ch.gdevxy.gemumasuta.world.CampaignId;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.time.Instant;
import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

@Repository
@RequiredArgsConstructor
class JdbcEvenings implements EveningRepository {

	private final JdbcClient jdbc;
	private final JsonColumns json;

	@Override
	public Optional<Evening> find(GmId owner, SessionId session) {
		return jdbc.sql("SELECT * FROM play.evening WHERE session_id = :session AND owner_id = :owner")
				.param("session", session.value()).param("owner", owner.value())
				.query(this::read).optional();
	}

	@Override
	public Optional<Evening> find(GmId owner, UUID id) {
		return jdbc.sql("SELECT * FROM play.evening WHERE id = :id AND owner_id = :owner")
				.param("id", id).param("owner", owner.value())
				.query(this::read).optional();
	}

	@Override
	public Set<UUID> learned(GmId owner, CampaignId campaign) {
		return new LinkedHashSet<>(jdbc.sql("""
				SELECT secret::uuid FROM play.evening, jsonb_array_elements_text(content -> 'learned') WITH ORDINALITY AS known (secret, position)
				WHERE campaign_id = :campaign AND owner_id = :owner ORDER BY id, position""")
				.param("campaign", campaign.value()).param("owner", owner.value())
				.query(UUID.class).list());
	}

	@Override
	public Optional<Evening> lock(GmId owner, UUID id) {
		return jdbc.sql("SELECT * FROM play.evening WHERE id = :id AND owner_id = :owner FOR UPDATE")
				.param("id", id).param("owner", owner.value())
				.query(this::read).optional();
	}

	@Override
	public List<Evening> lockAll(SessionId session) {
		return jdbc.sql("SELECT * FROM play.evening WHERE session_id = :session FOR UPDATE")
				.param("session", session.value())
				.query(this::read).list();
	}

	@Override
	public List<Evening> lockAll(CampaignId campaign) {
		return jdbc.sql("SELECT * FROM play.evening WHERE campaign_id = :campaign ORDER BY id FOR UPDATE")
				.param("campaign", campaign.value())
				.query(this::read).list();
	}

	@Override
	public List<Evening> lockAll(GmId owner) {
		return jdbc.sql("SELECT * FROM play.evening WHERE owner_id = :owner ORDER BY id FOR UPDATE")
				.param("owner", owner.value())
				.query(this::read).list();
	}

	@Override
	public void addIfFirst(Evening evening) {
		jdbc.sql("""
				INSERT INTO play.evening (id, owner_id, campaign_id, session_id, content)
				VALUES (:id, :owner, :campaign, :session, :content)
				ON CONFLICT (session_id) DO NOTHING""")
				.param("id", evening.id()).param("owner", evening.owner().value()).param("campaign", evening.campaign().value())
				.param("session", evening.session().value()).param("content", json.write(StoredEvening.of(evening.state())))
				.update();
	}

	@Override
	public void update(Evening evening) {
		jdbc.sql("UPDATE play.evening SET content = :content WHERE id = :id AND owner_id = :owner")
				.param("content", json.write(StoredEvening.of(evening.state())))
				.param("id", evening.id()).param("owner", evening.owner().value())
				.update();
	}

	@Override
	public void notePlayed(Evening evening, Instant at) {
		jdbc.sql("UPDATE play.evening SET last_played_at = :at WHERE id = :id AND owner_id = :owner")
				.param("at", at.atOffset(ZoneOffset.UTC)).param("id", evening.id()).param("owner", evening.owner().value())
				.update();
	}

	@Override
	public List<LastPlayed> lastPlayed(GmId owner) {
		return jdbc.sql("""
				SELECT * FROM (
					SELECT DISTINCT ON (campaign_id) campaign_id, session_id, last_played_at FROM play.evening
					WHERE owner_id = :owner ORDER BY campaign_id, last_played_at DESC NULLS LAST, id
				) AS latest ORDER BY last_played_at DESC NULLS LAST, campaign_id""")
				.param("owner", owner.value()).query(JdbcEvenings::readLastPlayed).list();
	}

	private static LastPlayed readLastPlayed(ResultSet row, int index) throws SQLException {
		var at = row.getObject("last_played_at", OffsetDateTime.class);
		return new LastPlayed(new CampaignId(row.getObject("campaign_id", UUID.class)), new SessionId(row.getObject("session_id", UUID.class)),
				at == null ? null : at.toInstant());
	}

	@Override
	public void remove(Evening evening) {
		jdbc.sql("DELETE FROM play.evening WHERE id = :id AND owner_id = :owner")
				.param("id", evening.id()).param("owner", evening.owner().value())
				.update();
	}

	private Evening read(ResultSet row, int index) throws SQLException {
		return new Evening(row.getObject("id", UUID.class), new GmId(row.getObject("owner_id", UUID.class)),
				new CampaignId(row.getObject("campaign_id", UUID.class)), new SessionId(row.getObject("session_id", UUID.class)),
				json.read(row, "content", StoredEvening.class).toState());
	}
}
