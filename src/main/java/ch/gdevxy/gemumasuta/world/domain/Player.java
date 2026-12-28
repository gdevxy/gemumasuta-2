package ch.gdevxy.gemumasuta.world.domain;

import java.util.UUID;

/**
 * Somebody who plays in a campaign.
 *
 * @param name empty while nobody wrote one
 * @param portrait null until one is brought
 */
public record Player(UUID id, String name, UUID portrait) {

	static Player called(String name) {
		return new Player(UUID.randomUUID(), name, null);
	}

	Player renamed(String newName) {
		return new Player(id, newName, portrait);
	}

	Player withPortrait(UUID picture) {
		return new Player(id, name, picture);
	}
}
