package ch.gdevxy.gemumasuta.world.adapter.out.persistence;

import ch.gdevxy.gemumasuta.shared.StaleVersionException;
import ch.gdevxy.gemumasuta.shared.persistence.JsonColumns;
import ch.gdevxy.gemumasuta.world.domain.Campaign;
import ch.gdevxy.gemumasuta.world.domain.People;
import ch.gdevxy.gemumasuta.world.domain.Person;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.util.UUID;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

@Repository
class JdbcPeople extends JdbcBelongings<Person> implements People {

	JdbcPeople(JdbcClient jdbc, JsonColumns json) {
		super(jdbc, json, "world.person");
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
