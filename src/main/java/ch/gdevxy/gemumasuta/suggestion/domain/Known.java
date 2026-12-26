package ch.gdevxy.gemumasuta.suggestion.domain;

import java.util.Set;
import java.util.UUID;

/** The people and secrets a story has right now. */
public record Known(Set<UUID> people, Set<UUID> secrets) {

	public static final Known NOTHING = new Known(Set.of(), Set.of());

	public Known {
		people = Set.copyOf(people);
		secrets = Set.copyOf(secrets);
	}
}
