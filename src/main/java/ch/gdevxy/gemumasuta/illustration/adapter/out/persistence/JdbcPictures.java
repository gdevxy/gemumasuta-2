package ch.gdevxy.gemumasuta.illustration.adapter.out.persistence;

import ch.gdevxy.gemumasuta.illustration.domain.ImageFormat;
import ch.gdevxy.gemumasuta.illustration.domain.Picture;
import ch.gdevxy.gemumasuta.illustration.domain.Pictures;
import ch.gdevxy.gemumasuta.shared.GmId;
import ch.gdevxy.gemumasuta.world.CampaignId;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

@Repository
@RequiredArgsConstructor
class JdbcPictures implements Pictures {

	private final JdbcClient jdbc;

	@Override
	public Optional<Picture> find(UUID id) {
		return jdbc.sql("SELECT * FROM illustration.picture WHERE id = :id")
				.param("id", id)
				.query(JdbcPictures::picture)
				.optional();
	}

	@Override
	public List<Picture> ofCampaign(CampaignId campaign) {
		return jdbc.sql("SELECT * FROM illustration.picture WHERE campaign_id = :campaign")
				.param("campaign", campaign.value())
				.query(JdbcPictures::picture)
				.list();
	}

	@Override
	public void add(Picture picture) {
		jdbc.sql("INSERT INTO illustration.picture (id, campaign_id, owner_id, media_type) VALUES (:id, :campaign, :owner, :mediaType)")
				.param("id", picture.id())
				.param("campaign", picture.campaign().value())
				.param("owner", picture.owner().value())
				.param("mediaType", picture.format().mediaType())
				.update();
	}

	@Override
	public void remove(Picture picture) {
		jdbc.sql("DELETE FROM illustration.picture WHERE id = :id").param("id", picture.id()).update();
	}

	private static Picture picture(ResultSet row, int index) throws SQLException {
		return new Picture(row.getObject("id", UUID.class), new CampaignId(row.getObject("campaign_id", UUID.class)),
				new GmId(row.getObject("owner_id", UUID.class)), ImageFormat.ofMediaType(row.getString("media_type")));
	}
}
