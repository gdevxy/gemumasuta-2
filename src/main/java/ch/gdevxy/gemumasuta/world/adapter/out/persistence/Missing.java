package ch.gdevxy.gemumasuta.world.adapter.out.persistence;

import java.util.List;

/** Older rows may lack fields that were added later. */
final class Missing {

	private Missing() {
	}

	static String asEmpty(String stored) {
		return stored == null ? "" : stored;
	}

	static <T> List<T> asEmpty(List<T> stored) {
		return stored == null ? List.of() : stored;
	}
}
