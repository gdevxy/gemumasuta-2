package ch.gdevxy.gemumasuta.play.adapter.out.persistence;

import java.util.Collection;
import java.util.List;
import java.util.Map;
import java.util.function.Function;

/** Content stored by an older version may lack a collection. */
final class Missing {

	private Missing() {
	}

	static <S, T> List<T> toList(Collection<S> stored, Function<S, T> conversion) {
		return stored == null ? List.of() : stored.stream().map(conversion).toList();
	}

	static <T> List<T> toList(Collection<T> stored) {
		return toList(stored, Function.identity());
	}

	static <K, V> Map<K, V> toMap(Map<K, V> stored) {
		return stored == null ? Map.of() : stored;
	}
}
