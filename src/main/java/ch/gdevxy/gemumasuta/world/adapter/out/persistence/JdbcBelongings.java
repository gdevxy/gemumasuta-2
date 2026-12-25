package ch.gdevxy.gemumasuta.world.adapter.out.persistence;

import ch.gdevxy.gemumasuta.shared.InvalidInputException;
import ch.gdevxy.gemumasuta.shared.persistence.JsonColumns;
import ch.gdevxy.gemumasuta.world.domain.Belongings;
import ch.gdevxy.gemumasuta.world.domain.Campaign;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.jdbc.core.simple.JdbcClient.StatementSpec;

abstract class JdbcBelongings<T> implements Belongings<T> {

	private static final String ONE = " WHERE id = :id AND campaign_id = :campaign AND gm_id = :gm";

	private final JdbcClient jdbc;
	private final JsonColumns json;
	private final String table;

	JdbcBelongings(JdbcClient jdbc, JsonColumns json, String table) {
		this.jdbc = jdbc;
		this.json = json;
		this.table = table;
	}

	abstract UUID id(T item);

	abstract Object stored(T item);

	abstract T read(UUID id, ResultSet row) throws SQLException;

	@Override
	public List<T> all(Campaign campaign) {
		return of(campaign, "SELECT * FROM " + table + " WHERE campaign_id = :campaign AND gm_id = :gm ORDER BY position")
				.query((row, number) -> read(row)).list();
	}

	@Override
	public Optional<T> find(Campaign campaign, UUID id) {
		return of(campaign, "SELECT * FROM " + table + ONE).param("id", id)
				.query((row, number) -> read(row)).optional();
	}

	@Override
	public void add(Campaign campaign, T item) {
		try {
			of(campaign, "INSERT INTO " + table + " (id, campaign_id, gm_id, content) VALUES (:id, :campaign, :gm, :content)")
					.param("id", id(item)).param("content", json.write(stored(item))).update();
		} catch (DuplicateKeyException e) {
			throw new InvalidInputException("This was already added. Start again from a new copy");
		}
	}

	@Override
	public boolean remove(Campaign campaign, UUID id) {
		return of(campaign, "DELETE FROM " + table + ONE).param("id", id).update() == 1;
	}

	final StatementSpec change(Campaign campaign, T item, String assignments, String condition) {
		return of(campaign, "UPDATE " + table + " SET " + assignments + ONE + condition)
				.param("id", id(item)).param("content", json.write(stored(item)));
	}

	final <S> S content(ResultSet row, Class<S> type) throws SQLException {
		return json.read(row, "content", type);
	}

	private T read(ResultSet row) throws SQLException {
		return read(row.getObject("id", UUID.class), row);
	}

	private StatementSpec of(Campaign campaign, String sql) {
		return jdbc.sql(sql).param("campaign", campaign.id().value()).param("gm", campaign.gm().value());
	}
}
