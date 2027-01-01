package ch.gdevxy.gemumasuta.world.adapter.out.persistence;

import ch.gdevxy.gemumasuta.shared.StaleVersionException;
import ch.gdevxy.gemumasuta.shared.persistence.JsonColumns;
import ch.gdevxy.gemumasuta.world.domain.Campaign;
import ch.gdevxy.gemumasuta.world.domain.People;
import ch.gdevxy.gemumasuta.world.domain.Person;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.util.Collection;
import java.util.Set;
import java.util.UUID;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

@Repository
class JdbcPeople extends JdbcBelongings<Person> implements People {

	private final JdbcClient jdbc;

	JdbcPeople(JdbcClient jdbc, JsonColumns json) {
		super(jdbc, json, "world.person");
		this.jdbc = jdbc;
	}

	@Override
	public void update(Campaign campaign, Person person) {
		int updated = change(campaign, person, "version = :version, content = :content", " AND version = :version - 1")
				.param("version", person.version()).update();
		if (updated == 0) {
			throw new StaleVersionException(person.profile().name());
		}
	}

	@Override
	public Set<UUID> portraitsAmong(Collection<UUID> pictures) {
		return jdbc.sql("SELECT (content ->> 'portrait')::uuid FROM world.person WHERE content ->> 'portrait' = ANY (:pictures)")
				.param("pictures", pictures.stream().map(UUID::toString).toArray(String[]::new)).query(UUID.class).set();
	}

	@Override
	UUID id(Person person) {
		return person.id();
	}

	@Override
	Object stored(Person person) {
		return StoredPerson.of(person);
	}

	@Override
	Person read(UUID id, ResultSet row) throws SQLException {
		return content(row, StoredPerson.class).toPerson(id, row.getLong("version"));
	}
}
