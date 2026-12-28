package ch.gdevxy.gemumasuta.script.adapter.out.persistence;

import ch.gdevxy.gemumasuta.illustration.PictureUsers;
import java.util.Collection;
import java.util.Set;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

@Repository
@RequiredArgsConstructor
class JdbcScenePictures implements PictureUsers {

	private final JdbcClient jdbc;

	@Override
	public Set<UUID> inUse(Collection<UUID> pictures) {
		if (pictures.isEmpty()) {
			return Set.of();
		}
		return jdbc.sql("""
				SELECT picture_id FROM script.scene WHERE picture_id IN (:pictures)
				UNION
				SELECT (content #>> '{fight,map,pictureId}')::uuid FROM script.scene WHERE content #>> '{fight,map,pictureId}' IN (:names)""")
				.param("pictures", pictures).param("names", pictures.stream().map(UUID::toString).toList())
				.query(UUID.class)
				.set();
	}
}
