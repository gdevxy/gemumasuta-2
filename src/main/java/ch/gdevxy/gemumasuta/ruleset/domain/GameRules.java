package ch.gdevxy.gemumasuta.ruleset.domain;

import ch.gdevxy.gemumasuta.ruleset.CombatProfile;
import ch.gdevxy.gemumasuta.ruleset.GameSystem;

/** Everything one game needs to be supported. */
public interface GameRules {

	GameSystem system();

	CombatProfile combatProfile(Sheet sheet);
}
