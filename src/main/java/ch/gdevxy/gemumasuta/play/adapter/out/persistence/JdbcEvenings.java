package ch.gdevxy.gemumasuta.play.adapter.out.persistence;

import ch.gdevxy.gemumasuta.play.EveningView.Spoken;
import ch.gdevxy.gemumasuta.play.domain.Cue;
import ch.gdevxy.gemumasuta.play.domain.Evening;
import ch.gdevxy.gemumasuta.play.domain.EveningRepository;
import ch.gdevxy.gemumasuta.play.domain.Improvisation;
import ch.gdevxy.gemumasuta.play.domain.LogEntry;
import ch.gdevxy.gemumasuta.script.SessionId;
import ch.gdevxy.gemumasuta.shared.GmId;
import ch.gdevxy.gemumasuta.shared.persistence.JsonColumns;
import ch.gdevxy.gemumasuta.world.CampaignId;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.util.List;
import java.util.Map;
import java.util.Optional;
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
	public void addIfFirst(Evening evening) {
		jdbc.sql("""
				INSERT INTO play.evening (id, owner_id, campaign_id, session_id, content, version)
				VALUES (:id, :owner, :campaign, :session, :content, 1)
				ON CONFLICT (session_id) DO NOTHING""")
				.param("id", evening.id()).param("owner", evening.owner().value()).param("campaign", evening.campaign().value())
				.param("session", evening.session().value()).param("content", json.write(StoredEvening.of(evening.state())))
				.update();
	}

	@Override
	public void update(Evening evening) {
		jdbc.sql("UPDATE play.evening SET content = :content, version = version + 1 WHERE id = :id AND owner_id = :owner")
				.param("content", json.write(StoredEvening.of(evening.state())))
				.param("id", evening.id()).param("owner", evening.owner().value())
				.update();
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

	private record StoredEvening(UUID currentScene, List<UUID> visited, int hour, Map<UUID, Integer> readUpTo, List<UUID> learned,
			List<StoredCue> cues, List<StoredLogEntry> log, UUID battle) {

		static StoredEvening of(Evening.State state) {
			return new StoredEvening(state.currentScene(), state.visited(), state.hour(), state.readUpTo(), state.learned(),
					state.cues().stream().map(StoredCue::of).toList(),
					state.log().stream().map(entry -> new StoredLogEntry(entry.text(), entry.about())).toList(), state.battle());
		}

		Evening.State toState() {
			return new Evening.State(currentScene, visited, hour, readUpTo, learned, cues.stream().map(StoredCue::toCue).toList(),
					log.stream().map(entry -> new LogEntry(entry.text(), entry.about())).toList(), battle);
		}
	}

	private record StoredCue(UUID id, UUID scene, String prompt, String read, List<Spoken> lines, String note, boolean kept) {

		static StoredCue of(Cue cue) {
			var words = cue.words();
			return new StoredCue(cue.id(), cue.sceneId(), words.prompt(), words.read(), words.lines(), words.note(), cue.kept());
		}

		Cue toCue() {
			return new Cue(id, scene, new Improvisation(prompt, read, lines, note), kept);
		}
	}

	private record StoredLogEntry(String text, UUID about) {
	}
}
