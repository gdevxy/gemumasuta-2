package ch.gdevxy.gemumasuta.script.adapter.out.persistence;

import java.util.List;
import java.util.function.Function;

/** Content stored by an older version may lack a list. */
final class Missing {

	private Missing() {
	}

	static <S, T> List<T> toList(List<S> stored, Function<S, T> conversion) {
		return stored == null ? List.of() : stored.stream().map(conversion).toList();
	}

	static <T> List<T> toList(List<T> stored) {
		return toList(stored, Function.identity());
	}
}
