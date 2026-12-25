package ch.gdevxy.gemumasuta.world.domain;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

/** What a campaign holds, in the order it was added. */
public interface Belongings<T> {

	List<T> all(Campaign campaign);

	Optional<T> find(Campaign campaign, UUID id);

	/** @throws ch.gdevxy.gemumasuta.shared.InvalidInputException when the id is already used, in any campaign */
	void add(Campaign campaign, T item);

	/** @return false when there was nothing to remove */
	boolean remove(Campaign campaign, UUID id);
}
