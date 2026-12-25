package ch.gdevxy.gemumasuta.world.domain;

import ch.gdevxy.gemumasuta.shared.StaleVersionException;
import java.util.UUID;

/** @param portrait null until one is painted */
public record Person(UUID id, Profile profile, UUID portrait, long version) {

	public static Person meet(UUID id, Profile profile) {
		return new Person(id, profile, null, 0);
	}

	public Person revise(Profile profile, long readVersion) {
		if (readVersion != version) {
			throw new StaleVersionException(this.profile.name());
		}
		return new Person(id, profile, portrait, version + 1);
	}

	public Person withPortrait(UUID picture) {
		return new Person(id, profile, picture, version + 1);
	}
}
