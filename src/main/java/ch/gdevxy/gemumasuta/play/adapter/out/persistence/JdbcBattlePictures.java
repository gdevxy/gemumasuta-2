package ch.gdevxy.gemumasuta.play.adapter.out.persistence;

import ch.gdevxy.gemumasuta.illustration.PictureUsers;
import java.util.Collection;
import java.util.Set;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

@Repository
@RequiredArgsConstructor
class JdbcBattlePictures implements PictureUsers {

	private final JdbcClient jdbc;

	@Override
	public Set<UUID> inUse(Collection<UUID> pictures) {
		if (pictures.isEmpty()) {
			return Set.of();
		}
		return jdbc.sql("SELECT DISTINCT content #>> '{map,pictureId}' FROM play.battle WHERE content #>> '{map,pictureId}' IN (:pictures) AND NOT ended")
				.param("pictures", pictures.stream().map(UUID::toString).toList())
				.query((row, _) -> UUID.fromString(row.getString(1)))
				.set();
	}
}
