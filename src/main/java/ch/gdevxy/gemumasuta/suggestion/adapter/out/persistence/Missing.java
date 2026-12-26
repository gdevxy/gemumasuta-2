package ch.gdevxy.gemumasuta.suggestion.adapter.out.persistence;

import java.util.List;
import java.util.function.Function;

/** What was stored by an older version may lack a part. */
final class Missing {

	private Missing() {
	}

	static String asEmpty(String stored) {
		return stored == null ? "" : stored;
	}

	static <T> List<T> asEmpty(List<T> stored) {
		return stored == null ? List.of() : stored;
	}

	static <S, T> List<T> toList(List<S> stored, Function<S, T> conversion) {
		return asEmpty(stored).stream().map(conversion).toList();
	}
}
