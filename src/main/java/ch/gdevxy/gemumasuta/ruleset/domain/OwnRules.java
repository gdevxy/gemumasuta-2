package ch.gdevxy.gemumasuta.ruleset.domain;

import java.util.Map;
import java.util.Optional;

/** The games whose fights need more than blocks, by the name their file uses. */
public final class OwnRules {

	private static final Map<String, FightRules> BY_NAME = Map.of("fifth-edition", new FifthEdition(), "draw-steel", new DrawSteel());

	private OwnRules() {
	}

	public static Optional<FightRules> called(String name) {
		return Optional.ofNullable(BY_NAME.get(name));
	}
}
