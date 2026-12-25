package ch.gdevxy.gemumasuta.assistant.adapter.out.persistence;

import ch.gdevxy.gemumasuta.assistant.domain.DailyLimit;
import ch.gdevxy.gemumasuta.assistant.domain.UsageLedger;
import ch.gdevxy.gemumasuta.shared.GmId;
import java.time.LocalDate;
import java.util.Optional;
import lombok.RequiredArgsConstructor;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;
import org.springframework.transaction.annotation.Transactional;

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
	public int usedTodayByEverybody() {
		return jdbc.sql("SELECT coalesce(sum(used), 0) FROM assistant.daily_usage WHERE day = " + TODAY).query(Integer.class).single();
	}

	@Override
	@Transactional
	public Optional<LocalDate> take(GmId gm, int calls, DailyLimit limit) {
		jdbc.sql("SELECT pg_advisory_xact_lock(hashtext('assistant.daily_usage'))::text").query(String.class).single();
		return usedTodayByEverybody() + calls > limit.together() ? Optional.empty() : take(gm, calls, limit.each());
	}

	private Optional<LocalDate> take(GmId gm, int calls, int limit) {
		return jdbc.sql("INSERT INTO assistant.daily_usage AS usage (gm_id, day, used) SELECT :gm, " + TODAY + ", :calls WHERE :calls <= :limit "
						+ "ON CONFLICT (gm_id, day) DO UPDATE SET used = usage.used + :calls WHERE usage.used + :calls <= :limit RETURNING day")
				.param("gm", gm.value()).param("calls", calls).param("limit", limit).query(LocalDate.class).optional();
	}

	@Override
	public void giveBack(GmId gm, LocalDate day, int calls) {
		jdbc.sql("UPDATE assistant.daily_usage SET used = greatest(0, used - :calls) WHERE gm_id = :gm AND day = :day")
				.param("gm", gm.value()).param("day", day).param("calls", calls).update();
	}
}
