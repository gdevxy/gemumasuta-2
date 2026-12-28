package ch.gdevxy.gemumasuta.script.adapter.out.persistence;

import ch.gdevxy.gemumasuta.script.domain.Pin;
import ch.gdevxy.gemumasuta.script.domain.Pins;
import ch.gdevxy.gemumasuta.shared.GmId;
import ch.gdevxy.gemumasuta.world.CampaignId;
import java.util.List;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

@Repository
@RequiredArgsConstructor
class JdbcPins implements Pins {

	private final JdbcClient jdbc;

	@Override
	public List<Pin> of(GmId owner, CampaignId campaign) {
		return jdbc.sql("SELECT * FROM script.pin WHERE owner_id = :owner AND campaign_id = :campaign ORDER BY position")
				.param("owner", owner.value()).param("campaign", campaign.value())
				.query((row, _) -> new Pin(row.getObject("id", UUID.class), owner, campaign, row.getObject("book_id", UUID.class), row.getInt("page"),
						row.getString("title"))).list();
	}

	@Override
	public void put(Pin pin) {
		jdbc.sql("""
				INSERT INTO script.pin (id, owner_id, campaign_id, book_id, page, title) VALUES (:id, :owner, :campaign, :book, :page, :title)
				ON CONFLICT (campaign_id, book_id, page) DO UPDATE SET title = excluded.title""")
				.param("id", pin.id()).param("owner", pin.owner().value()).param("campaign", pin.campaign().value())
				.param("book", pin.book()).param("page", pin.page()).param("title", pin.title()).update();
	}

	@Override
	public boolean remove(GmId owner, CampaignId campaign, UUID id) {
		return jdbc.sql("DELETE FROM script.pin WHERE id = :id AND owner_id = :owner AND campaign_id = :campaign")
				.param("id", id).param("owner", owner.value()).param("campaign", campaign.value()).update() == 1;
	}

	@Override
	public void removeAll(CampaignId campaign) {
		removeAll("campaign_id", campaign.value());
	}

	@Override
	public void removeAll(UUID book) {
		removeAll("book_id", book);
	}

	@Override
	public void removeAll(GmId owner) {
		removeAll("owner_id", owner.value());
	}

	/** Always in the same order, because all stories and books of an account are removed at the same time. */
	private void removeAll(String column, UUID value) {
		jdbc.sql("DELETE FROM script.pin WHERE id IN (SELECT id FROM script.pin WHERE %s = :value ORDER BY id FOR UPDATE)".formatted(column))
				.param("value", value).update();
	}
}
