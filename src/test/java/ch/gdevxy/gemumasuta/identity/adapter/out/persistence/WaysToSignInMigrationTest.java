package ch.gdevxy.gemumasuta.identity.adapter.out.persistence;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.Map;
import java.util.UUID;
import org.flywaydb.core.Flyway;
import org.junit.jupiter.api.Test;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.jdbc.datasource.DriverManagerDataSource;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;
import org.testcontainers.postgresql.PostgreSQLContainer;

@Testcontainers
class WaysToSignInMigrationTest {

	@Container
	private static final PostgreSQLContainer POSTGRES = new PostgreSQLContainer("postgres:18");

	@Test
	void who_signed_in_before_counts_as_connected_since_the_account_exists_and_the_version_before_goes_on_working() {
		var source = new DriverManagerDataSource(POSTGRES.getJdbcUrl(), POSTGRES.getUsername(), POSTGRES.getPassword());
		var jdbc = JdbcClient.create(source);
		Flyway.configure().dataSource(source).target("167").load().migrate();
		openAccountLikeTheVersionBefore(jdbc, "early");
		jdbc.sql("UPDATE identity.account SET created_at = '2026-01-02T03:04:05Z'").update();

		Flyway.configure().dataSource(source).target("168").load().migrate();
		openAccountLikeTheVersionBefore(jdbc, "late");

		assertThat(way(jdbc, "early")).containsEntry("name", "Nova").containsEntry("email", "nova@example.org").containsEntry("since", "2026-01-02 03:04:05");
		assertThat(way(jdbc, "late")).containsEntry("name", null).doesNotContainEntry("since", null);
	}

	private static void openAccountLikeTheVersionBefore(JdbcClient jdbc, String subject) {
		var id = UUID.randomUUID();
		jdbc.sql("INSERT INTO identity.account (id, name, email) VALUES (:id, 'Nova', 'nova@example.org')").param("id", id).update();
		jdbc.sql("INSERT INTO identity.external_identity (provider, subject, account_id) VALUES ('github', :subject, :id)").param("subject", subject).param("id", id).update();
	}

	private static Map<String, Object> way(JdbcClient jdbc, String subject) {
		return jdbc.sql("SELECT name, email, to_char(connected_at AT TIME ZONE 'UTC', 'YYYY-MM-DD HH24:MI:SS') AS since FROM identity.external_identity WHERE subject = :subject")
				.param("subject", subject).query().singleRow();
	}
}
