package ch.gdevxy.gemumasuta.script.domain;

import ch.gdevxy.gemumasuta.shared.GmId;
import ch.gdevxy.gemumasuta.world.CampaignId;
import java.util.List;
import java.util.UUID;

public interface Pins {

	/** In the order they were pinned. */
	List<Pin> of(GmId owner, CampaignId campaign);

	/** The same page again only changes its title. */
	void put(Pin pin);

	/** @return false when there is no such pin */
	boolean remove(GmId owner, CampaignId campaign, UUID id);

	void removeAll(CampaignId campaign);

	void removeAll(UUID book);

	void removeAll(GmId owner);
}
