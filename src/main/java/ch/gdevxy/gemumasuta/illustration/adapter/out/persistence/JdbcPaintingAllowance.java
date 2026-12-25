package ch.gdevxy.gemumasuta.illustration.adapter.out.persistence;

import ch.gdevxy.gemumasuta.illustration.domain.PaintingAllowance;
import ch.gdevxy.gemumasuta.shared.GmId;
import java.time.LocalDate;
import lombok.RequiredArgsConstructor;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

@Repository
@RequiredArgsConstructor
class JdbcPaintingAllowance implements PaintingAllowance {

	private final JdbcClient jdbc;

	@Override
	public boolean take(GmId gm, LocalDate day, int limit) {
		return jdbc.sql("""
				INSERT INTO illustration.painting_allowance AS today (owner_id, day, paintings)
				SELECT :gm, :day, 1 WHERE :limit > 0
				ON CONFLICT (owner_id, day) DO UPDATE SET paintings = today.paintings + 1 WHERE today.paintings < :limit
				""")
				.param("gm", gm.value())
				.param("day", day)
				.param("limit", limit)
				.update() == 1;
	}

	@Override
	public void giveBack(GmId gm, LocalDate day) {
		jdbc.sql("UPDATE illustration.painting_allowance SET paintings = paintings - 1 WHERE owner_id = :gm AND day = :day AND paintings > 0")
				.param("gm", gm.value())
				.param("day", day)
				.update();
	}
}
