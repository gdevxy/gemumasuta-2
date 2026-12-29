package ch.gdevxy.gemumasuta.ruleset.domain;

import ch.gdevxy.gemumasuta.ruleset.CombatProfile.DamageTrack;

/** How a game writes down what somebody has suffered. */
public sealed interface Track permits Boxes, GradedBoxes, NamedSteps {

	String key();

	String label();

	DamageTrack of(Sheet sheet);
}
