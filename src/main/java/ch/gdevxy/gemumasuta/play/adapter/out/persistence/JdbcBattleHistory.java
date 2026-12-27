package ch.gdevxy.gemumasuta.play.adapter.out.persistence;

import ch.gdevxy.gemumasuta.play.domain.BattleHistory;
import ch.gdevxy.gemumasuta.play.domain.Step;
import ch.gdevxy.gemumasuta.shared.persistence.JsonColumns;
import java.util.Optional;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

@Repository
@RequiredArgsConstructor
class JdbcBattleHistory implements BattleHistory {

	private static final int REMEMBERED = 50;

	private final JdbcClient jdbc;
	private final JsonColumns json;

	@Override
	public Optional<Step> latest(UUID battle) {
		return jdbc.sql("SELECT version, what, content FROM play.battle_step WHERE battle_id = :battle ORDER BY version DESC LIMIT 1")
				.param("battle", battle)
				.query((row, _) -> new Step(row.getLong("version"), row.getString("what"), json.read(row, "content", StoredBattle.class).toState()))
				.optional();
	}

	@Override
	public Optional<String> latestDeed(UUID battle) {
		return jdbc.sql("SELECT what FROM play.battle_step WHERE battle_id = :battle ORDER BY version DESC LIMIT 1")
				.param("battle", battle).query(String.class).optional();
	}

	@Override
	public void add(UUID battle, Step step) {
		jdbc.sql("INSERT INTO play.battle_step (battle_id, version, what, content) VALUES (:battle, :version, :what, :content)")
				.param("battle", battle).param("version", step.version()).param("what", step.what())
				.param("content", json.write(StoredBattle.of(step.before()))).update();
		jdbc.sql("""
				DELETE FROM play.battle_step WHERE battle_id = :battle AND version <= (
					SELECT version FROM play.battle_step WHERE battle_id = :battle ORDER BY version DESC OFFSET :remembered LIMIT 1)""")
				.param("battle", battle).param("remembered", REMEMBERED).update();
	}

	@Override
	public void remove(UUID battle, Step step) {
		jdbc.sql("DELETE FROM play.battle_step WHERE battle_id = :battle AND version = :version")
				.param("battle", battle).param("version", step.version()).update();
	}

	@Override
	public void clear(UUID battle) {
		jdbc.sql("DELETE FROM play.battle_step WHERE battle_id = :battle").param("battle", battle).update();
	}
}
