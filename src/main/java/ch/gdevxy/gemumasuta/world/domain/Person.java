package ch.gdevxy.gemumasuta.world.domain;

import ch.gdevxy.gemumasuta.bookshelf.Bookshelf.Place;
import ch.gdevxy.gemumasuta.shared.StaleVersionException;
import java.util.UUID;

/**
 * @param portrait null until one is painted
 * @param source the page of a book they come from, or null
 */
public record Person(UUID id, Profile profile, UUID portrait, Place source, long version) {

	public static Person meet(UUID id, Profile profile, Place source) {
		return new Person(id, profile, null, source, 0);
	}

	/** @param source null leaves it as it is */
	public Person revise(Profile profile, Place source, long readVersion) {
		if (readVersion != version) {
			throw new StaleVersionException(this.profile.name());
		}
		return new Person(id, profile, portrait, source == null ? this.source : source, version + 1);
	}

	public Person withPortrait(UUID picture) {
		return new Person(id, profile, picture, source, version + 1);
	}
}
