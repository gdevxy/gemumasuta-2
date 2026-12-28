package ch.gdevxy.gemumasuta.world.domain;

import ch.gdevxy.gemumasuta.shared.GmId;
import ch.gdevxy.gemumasuta.world.CampaignId;
import java.util.List;
import java.util.Optional;

public interface Campaigns {

	/** Newest first. */
	List<CampaignCard> cards(GmId gm);

	int count(GmId gm);

	Optional<Campaign> find(GmId gm, CampaignId id);

	/** Everything that changes a world goes through this, so changes to one campaign happen one after the other. */
	Optional<Campaign> findToChange(GmId gm, CampaignId id);

	void add(Campaign campaign);

	void update(Campaign campaign);

	/** Stores a campaign that stayed the same version. */
	void updateQuietly(Campaign campaign);

	void remove(Campaign campaign);
}
