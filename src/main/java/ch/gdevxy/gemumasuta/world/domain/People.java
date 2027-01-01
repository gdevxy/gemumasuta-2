package ch.gdevxy.gemumasuta.world.domain;

import java.util.Collection;
import java.util.Set;
import java.util.UUID;

public interface People extends Belongings<Person> {

	void update(Campaign campaign, Person person);

	/** @return those of the pictures that are the portrait of somebody, in any story */
	Set<UUID> portraitsAmong(Collection<UUID> pictures);
}
