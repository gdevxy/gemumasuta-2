package ch.gdevxy.gemumasuta.play.adapter.out.persistence;

import ch.gdevxy.gemumasuta.play.domain.Battle;
import ch.gdevxy.gemumasuta.play.domain.BattleRepository;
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
class JdbcBattles implements BattleRepository {

	private static final String BY_ID = "SELECT * FROM play.battle WHERE id = :id AND owner_id = :owner";

	private final JdbcClient jdbc;
	private final JsonColumns json;

	@Override
	public Optional<Battle> find(GmId owner, UUID id) {
		return jdbc.sql(BY_ID).param("id", id).param("owner", owner.value()).query(this::read).optional();
	}

	@Override
	public Optional<Battle> lock(GmId owner, UUID id) {
		return jdbc.sql(BY_ID + " FOR UPDATE").param("id", id).param("owner", owner.value()).query(this::read).optional();
	}

	@Override
	public List<Battle> lockRunning(CampaignId campaign) {
		return jdbc.sql("""
				SELECT battle.* FROM play.battle JOIN play.evening ON evening.id = battle.evening_id
				WHERE evening.campaign_id = :campaign AND NOT battle.ended ORDER BY battle.id FOR UPDATE OF battle""")
				.param("campaign", campaign.value()).query(this::read).list();
	}

	@Override
	public Optional<Battle> findRunning(String tableCode) {
		return jdbc.sql("SELECT * FROM play.battle WHERE table_code = :code AND NOT ended").param("code", tableCode)
				.query(this::read).optional();
	}

	@Override
	public void add(Battle battle) {
		jdbc.sql("""
				INSERT INTO play.battle (id, owner_id, evening_id, table_code, ended, content, version)
				VALUES (:id, :owner, :evening, :code, :ended, :content, :version)""")
				.param("id", battle.id()).param("owner", battle.owner().value()).param("evening", battle.evening())
				.param("code", battle.tableCode()).param("ended", battle.ended())
				.param("content", json.write(StoredBattle.of(battle.state()))).param("version", battle.version())
				.update();
	}

	@Override
	public void update(Battle battle) {
		jdbc.sql("UPDATE play.battle SET ended = :ended, content = :content, version = :version + 1 WHERE id = :id AND owner_id = :owner")
				.param("ended", battle.ended()).param("content", json.write(StoredBattle.of(battle.state())))
				.param("version", battle.version()).param("id", battle.id()).param("owner", battle.owner().value())
				.update();
	}

	private Battle read(ResultSet row, int index) throws SQLException {
		return new Battle(row.getObject("id", UUID.class), new GmId(row.getObject("owner_id", UUID.class)),
				row.getObject("evening_id", UUID.class), row.getString("table_code"), row.getBoolean("ended"),
				json.read(row, "content", StoredBattle.class).toState(), row.getLong("version"));
	}
}
