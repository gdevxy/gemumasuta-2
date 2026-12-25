package ch.gdevxy.gemumasuta.assistant.adapter.out.persistence;

import ch.gdevxy.gemumasuta.assistant.domain.UsageLedger;
import ch.gdevxy.gemumasuta.shared.GmId;
import java.time.LocalDate;
import java.util.Optional;
import lombok.RequiredArgsConstructor;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

@Repository
@RequiredArgsConstructor
class JdbcUsageLedger implements UsageLedger {

	private static final String TODAY = "(now() AT TIME ZONE 'UTC')::date";

	private final JdbcClient jdbc;

	@Override
	public int usedToday(GmId gm) {
		return jdbc.sql("SELECT used FROM assistant.daily_usage WHERE gm_id = :gm AND day = " + TODAY)
				.param("gm", gm.value()).query(Integer.class).optional().orElse(0);
	}

	@Override
	public Optional<LocalDate> take(GmId gm, int limit) {
		return jdbc.sql("INSERT INTO assistant.daily_usage AS usage (gm_id, day, used) SELECT :gm, " + TODAY + ", 1 WHERE :limit > 0 "
						+ "ON CONFLICT (gm_id, day) DO UPDATE SET used = usage.used + 1 WHERE usage.used < :limit RETURNING day")
				.param("gm", gm.value()).param("limit", limit).query(LocalDate.class).optional();
	}

	@Override
	public void giveBack(GmId gm, LocalDate day) {
		jdbc.sql("UPDATE assistant.daily_usage SET used = used - 1 WHERE gm_id = :gm AND day = :day AND used > 0")
				.param("gm", gm.value()).param("day", day).update();
	}
}
