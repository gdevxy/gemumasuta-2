package ch.gdevxy.gemumasuta.ruleset.domain;

import ch.gdevxy.gemumasuta.ruleset.CreatureSigns;
import ch.gdevxy.gemumasuta.ruleset.GameSystem;

/**
 * Everything one game needs to be supported.
 *
 * @param creatureSigns numbers and labels that stand in every description of a creature, also in translations where they are known
 * @param position where it stands among the others, the first one first
 */
public record Game(GameSystem system, CreatureSigns creatureSigns, FightRules fight, Availability availability, int position) {

	public enum Availability {

		/** Nobody can know about it yet, except where hidden games are shown. */
		HIDDEN,
		OFFERED,
		/** What exists goes on working, and nothing new begins. */
		RETIRED
	}
}
