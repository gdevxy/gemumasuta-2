package ch.gdevxy.gemumasuta.illustration.domain;

import ch.gdevxy.gemumasuta.shared.GmId;
import ch.gdevxy.gemumasuta.world.CampaignId;
import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface Pictures {

	Optional<Picture> find(UUID id);

	/** Waits for whoever is just removing it. @return false when it is gone */
	boolean isStillThere(UUID id);

	List<Picture> ofOwner(GmId owner);

	List<Picture> ofCampaign(CampaignId campaign);

	/** The person's current picture and those it replaced. */
	List<Picture> ofPerson(CampaignId campaign, UUID person);

	List<Picture> replacedOf(CampaignId campaign, UUID person);

	List<Picture> replacedBefore(Instant moment);

	/** Pictures of places, whether or not something still uses them. */
	List<Picture> placesAddedBefore(Instant moment);

	void markReplaced(UUID id);

	void add(Picture picture);

	void remove(Picture picture);
}
