package ch.gdevxy.gemumasuta.ruleset.domain;

import ch.gdevxy.gemumasuta.ruleset.CombatProfile;

/** What a sheet means in a fight. */
public interface FightRules {

	CombatProfile combatProfile(Sheet sheet);
}
