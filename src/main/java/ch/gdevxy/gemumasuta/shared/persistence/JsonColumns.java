package ch.gdevxy.gemumasuta.shared.persistence;

import java.sql.ResultSet;
import java.sql.SQLException;
import java.sql.Types;
import org.springframework.jdbc.core.SqlParameterValue;
import org.springframework.stereotype.Component;
import tools.jackson.databind.json.JsonMapper;

/** Reads and writes the jsonb column in which an aggregate's content is stored (ADR 004). */
@Component
public class JsonColumns {

	private final JsonMapper json;

	JsonColumns(JsonMapper json) {
		this.json = json;
	}

	public SqlParameterValue write(Object content) {
		return new SqlParameterValue(Types.OTHER, json.writeValueAsString(content));
	}

	public <T> T read(ResultSet row, String column, Class<T> type) throws SQLException {
		return json.readValue(row.getString(column), type);
	}
}
