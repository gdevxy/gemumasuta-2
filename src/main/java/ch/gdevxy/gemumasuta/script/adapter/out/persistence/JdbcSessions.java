package ch.gdevxy.gemumasuta.script.adapter.out.persistence;

import ch.gdevxy.gemumasuta.script.SessionId;
import ch.gdevxy.gemumasuta.script.SessionView.Hour;
import ch.gdevxy.gemumasuta.script.domain.Session;
import ch.gdevxy.gemumasuta.script.domain.SessionHead;
import ch.gdevxy.gemumasuta.script.domain.Sessions;
import ch.gdevxy.gemumasuta.shared.GmId;
import ch.gdevxy.gemumasuta.shared.persistence.JsonColumns;
import ch.gdevxy.gemumasuta.world.CampaignId;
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
class JdbcSessions implements Sessions {

	private static final String BY_ID = "SELECT * FROM script.session WHERE id = :id AND owner_id = :owner";

	private final JdbcClient jdbc;
	private final JsonColumns json;

	@Override
	public Optional<Session> find(GmId owner, SessionId id) {
		return one(BY_ID, owner, id);
	}

	@Override
	public Optional<Session> lock(GmId owner, SessionId id) {
		return one(BY_ID + " FOR UPDATE", owner, id);
	}

	@Override
	public List<Session> ofCampaign(GmId owner, CampaignId campaign) {
		return jdbc.sql("SELECT * FROM script.session WHERE campaign_id = :campaign AND owner_id = :owner ORDER BY number")
				.param("campaign", campaign.value()).param("owner", owner.value())
				.query(this::read).list();
	}

	@Override
	public int nextNumber(CampaignId campaign) {
		jdbc.sql("SELECT pg_advisory_xact_lock(hashtextextended(:campaign, 0))").param("campaign", "script.session " + campaign.value())
				.query((row, index) -> true).single();
		return jdbc.sql("SELECT coalesce(max(number), 0) + 1 FROM script.session WHERE campaign_id = :campaign")
				.param("campaign", campaign.value())
				.query(Integer.class).single();
	}

	@Override
	public void add(Session session) {
		jdbc.sql("""
				INSERT INTO script.session (id, owner_id, campaign_id, number, content, version)
				VALUES (:id, :owner, :campaign, :number, :content, :version)""")
				.param("id", session.id().value()).param("owner", session.owner().value()).param("campaign", session.campaign().value())
				.param("number", session.number()).param("content", json.write(StoredSession.of(session))).param("version", session.version())
				.update();
	}

	@Override
	public void update(Session session) {
		jdbc.sql("UPDATE script.session SET content = :content, version = :version WHERE id = :id AND owner_id = :owner")
				.param("content", json.write(StoredSession.of(session))).param("version", session.version())
				.param("id", session.id().value()).param("owner", session.owner().value())
				.update();
	}

	@Override
	public void remove(Session session) {
		jdbc.sql("DELETE FROM script.session WHERE id = :id AND owner_id = :owner")
				.param("id", session.id().value()).param("owner", session.owner().value())
				.update();
	}

	@Override
	public List<SessionId> removeAll(CampaignId campaign) {
		return jdbc.sql("DELETE FROM script.session WHERE campaign_id = :campaign RETURNING id")
				.param("campaign", campaign.value())
				.query((row, index) -> new SessionId(row.getObject("id", UUID.class))).list();
	}

	private Optional<Session> one(String sql, GmId owner, SessionId id) {
		return jdbc.sql(sql).param("id", id.value()).param("owner", owner.value()).query(this::read).optional();
	}

	private Session read(ResultSet row, int index) throws SQLException {
		var stored = json.read(row, "content", StoredSession.class);
		return new Session(new SessionId(row.getObject("id", UUID.class)), new GmId(row.getObject("owner_id", UUID.class)),
				new CampaignId(row.getObject("campaign_id", UUID.class)), row.getInt("number"),
				new SessionHead(stored.title(), stored.recap(), stored.opening(), stored.timeline()), stored.sceneOrder(), row.getLong("version"));
	}

	private record StoredSession(String title, String recap, String opening, List<Hour> timeline, List<UUID> sceneOrder) {

		static StoredSession of(Session session) {
			var head = session.head();
			return new StoredSession(head.title(), head.recap(), head.opening(), head.timeline(), session.sceneOrder());
		}
	}
}
