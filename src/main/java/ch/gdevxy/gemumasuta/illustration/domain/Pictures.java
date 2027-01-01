package ch.gdevxy.gemumasuta.illustration.domain;

import ch.gdevxy.gemumasuta.shared.GmId;
import ch.gdevxy.gemumasuta.world.CampaignId;
import java.time.Instant;
import java.util.Collection;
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

	/** Portraits that were not replaced, whether or not somebody has them. */
	List<Picture> portraitsAddedBefore(Instant moment);

	void markReplaced(UUID id);

	/** Makes everyone else who adds pictures of this game master wait until the transaction ends. */
	void reserve(GmId owner);

	/** What all their pictures take, as far as it is known. */
	long bytes(GmId owner);

	/** @param size of the file in bytes */
	void add(Picture picture, long size);

	/**
	 * Removes the pictures and remembers their files, in one step.
	 *
	 * @return those that were still there
	 */
	List<UUID> discard(Collection<UUID> ids);

	/** Pictures that are gone while their files may still be there. */
	List<UUID> discarded();

	/** Once the file is deleted. Does nothing while somebody may still be writing it, so that it is deleted once more later. */
	void forget(UUID id, Instant now);
}
