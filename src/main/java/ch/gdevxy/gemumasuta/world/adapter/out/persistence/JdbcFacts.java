package ch.gdevxy.gemumasuta.world.adapter.out.persistence;

import ch.gdevxy.gemumasuta.shared.persistence.JsonColumns;
import ch.gdevxy.gemumasuta.world.WorldView.Origin;
import ch.gdevxy.gemumasuta.world.domain.Fact;
import ch.gdevxy.gemumasuta.world.domain.Facts;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.util.UUID;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

@Repository
class JdbcFacts extends JdbcBelongings<Fact> implements Facts {

	JdbcFacts(JdbcClient jdbc, JsonColumns json) {
		super(jdbc, json, "world.fact");
	}

	@Override
	UUID id(Fact fact) {
		return fact.id();
	}

	@Override
	Object stored(Fact fact) {
		return new StoredFact(fact.text(), fact.origin());
	}

	@Override
	Fact read(UUID id, ResultSet row) throws SQLException {
		var stored = content(row, StoredFact.class);
		return new Fact(id, stored.text(), stored.origin());
	}

	private record StoredFact(String text, Origin origin) {

		StoredFact {
			text = Missing.asEmpty(text);
			origin = origin == null ? Origin.WRITTEN : origin;
		}
	}
}
