package ch.gdevxy.gemumasuta.illustration.adapter.out.persistence;

import ch.gdevxy.gemumasuta.illustration.domain.ImageFormat;
import ch.gdevxy.gemumasuta.illustration.domain.Picture;
import ch.gdevxy.gemumasuta.illustration.domain.Pictures;
import ch.gdevxy.gemumasuta.shared.GmId;
import ch.gdevxy.gemumasuta.world.CampaignId;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.time.Instant;
import java.time.ZoneOffset;
import java.util.Collection;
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
	public boolean isStillThere(UUID id) {
		return jdbc.sql("SELECT id FROM illustration.picture WHERE id = :id FOR KEY SHARE").param("id", id).query(UUID.class).optional().isPresent();
	}

	@Override
	public List<Picture> ofOwner(GmId owner) {
		return jdbc.sql("SELECT * FROM illustration.picture WHERE owner_id = :owner")
				.param("owner", owner.value())
				.query(JdbcPictures::picture)
				.list();
	}

	@Override
	public List<Picture> ofCampaign(CampaignId campaign) {
		return jdbc.sql("SELECT * FROM illustration.picture WHERE campaign_id = :campaign")
				.param("campaign", campaign.value())
				.query(JdbcPictures::picture)
				.list();
	}

	@Override
	public List<Picture> ofPerson(CampaignId campaign, UUID person) {
		return ofPerson(campaign, person, "");
	}

	@Override
	public List<Picture> replacedOf(CampaignId campaign, UUID person) {
		return ofPerson(campaign, person, " AND replaced_at IS NOT NULL");
	}

	private List<Picture> ofPerson(CampaignId campaign, UUID person, String condition) {
		return jdbc.sql("SELECT * FROM illustration.picture WHERE campaign_id = :campaign AND person_id = :person" + condition)
				.param("campaign", campaign.value())
				.param("person", person)
				.query(JdbcPictures::picture)
				.list();
	}

	@Override
	public List<Picture> replacedBefore(Instant moment) {
		return jdbc.sql("SELECT * FROM illustration.picture WHERE replaced_at < :moment")
				.param("moment", moment.atOffset(ZoneOffset.UTC))
				.query(JdbcPictures::picture)
				.list();
	}

	@Override
	public List<Picture> placesAddedBefore(Instant moment) {
		return jdbc.sql("SELECT * FROM illustration.picture WHERE person_id IS NULL AND created_at < :moment")
				.param("moment", moment.atOffset(ZoneOffset.UTC))
				.query(JdbcPictures::picture)
				.list();
	}

	@Override
	public List<Picture> portraitsAddedBefore(Instant moment) {
		return jdbc.sql("SELECT * FROM illustration.picture WHERE person_id IS NOT NULL AND replaced_at IS NULL AND created_at < :moment")
				.param("moment", moment.atOffset(ZoneOffset.UTC))
				.query(JdbcPictures::picture)
				.list();
	}

	@Override
	public void markReplaced(UUID id) {
		jdbc.sql("UPDATE illustration.picture SET replaced_at = now() WHERE id = :id").param("id", id).update();
	}

	@Override
	public void reserve(GmId owner) {
		jdbc.sql("SELECT pg_advisory_xact_lock(hashtextextended('illustration ' || :owner, 0))").param("owner", owner.value().toString())
				.query((_, _) -> true).single();
	}

	@Override
	public long bytes(GmId owner) {
		return jdbc.sql("SELECT coalesce(sum(size), 0) FROM illustration.picture WHERE owner_id = :owner").param("owner", owner.value()).query(Long.class).single();
	}

	@Override
	public void add(Picture picture, long size) {
		jdbc.sql("""
				INSERT INTO illustration.picture (id, campaign_id, person_id, owner_id, media_type, size)
				VALUES (:id, :campaign, :person, :owner, :mediaType, :size)""")
				.param("id", picture.id())
				.param("campaign", picture.campaign().value())
				.param("person", picture.person())
				.param("owner", picture.owner().value())
				.param("mediaType", picture.format().mediaType())
				.param("size", size)
				.update();
	}

	/** Always in the same order, because an account and its stories are removed at the same time. */
	@Override
	public List<UUID> discard(Collection<UUID> ids) {
		return jdbc.sql("""
				WITH gone AS (
				  DELETE FROM illustration.picture
				  WHERE id IN (SELECT id FROM illustration.picture WHERE id = ANY (:ids) ORDER BY id FOR UPDATE)
				  RETURNING id, created_at)
				INSERT INTO illustration.discarded (picture_id, may_arrive_until)
				SELECT id, created_at + interval '1 hour' FROM gone RETURNING picture_id""")
				.param("ids", ids.toArray(UUID[]::new)).query(UUID.class).list();
	}

	@Override
	public List<UUID> discarded() {
		return jdbc.sql("SELECT picture_id FROM illustration.discarded").query(UUID.class).list();
	}

	@Override
	public void forget(UUID id, Instant now) {
		jdbc.sql("DELETE FROM illustration.discarded WHERE picture_id = :id AND may_arrive_until < :now")
				.param("id", id).param("now", now.atOffset(ZoneOffset.UTC)).update();
	}

	private static Picture picture(ResultSet row, int index) throws SQLException {
		return new Picture(row.getObject("id", UUID.class), new CampaignId(row.getObject("campaign_id", UUID.class)),
				row.getObject("person_id", UUID.class), new GmId(row.getObject("owner_id", UUID.class)), ImageFormat.ofMediaType(row.getString("media_type")));
	}
}
