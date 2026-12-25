package ch.gdevxy.gemumasuta.play.domain;

import ch.gdevxy.gemumasuta.ruleset.CombatProfile;
import ch.gdevxy.gemumasuta.ruleset.CombatProfile.DamageTrack;
import ch.gdevxy.gemumasuta.script.Spot;
import ch.gdevxy.gemumasuta.shared.InvalidInputException;
import ch.gdevxy.gemumasuta.world.WorldView.Attack;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;

/**
 * Someone on the battleground.
 *
 * @param personId null for a player, whose sheet stays with the player
 * @param initiative null when unknown, or when the game has none
 * @param profile null for a player
 * @param outByHand what the game master decided against the damage, or null when the damage decides
 */
public record Combatant(UUID id, String name, UUID personId, UUID portraitId, int x, int y, boolean hidden, Integer initiative,
		CombatProfile profile, List<Attack> attacks, Map<String, Integer> damage, Boolean outByHand) {

	private static final int LOWEST_SCORE = -99;
	private static final int HIGHEST_SCORE = 999;

	static Combatant player(String name, Spot spot) {
		return new Combatant(UUID.randomUUID(), name, null, null, spot.x(), spot.y(), false, null, null, List.of(), Map.of(), null);
	}

	public boolean player() {
		return personId == null;
	}

	public boolean out() {
		return outByHand != null ? outByHand : outByDamage();
	}

	public Condition condition() {
		if (out()) {
			return Condition.OUT;
		}
		if (tracks().stream().anyMatch(track -> damageOn(track) * 10 >= track.outAt() * 6 && damageOn(track) > 0)) {
			return Condition.BADLY_HURT;
		}
		return tracks().stream().anyMatch(track -> damageOn(track) > 0) ? Condition.HURT : Condition.UNHURT;
	}

	Combatant at(Spot spot) {
		return new Combatant(id, name, personId, portraitId, spot.x(), spot.y(), hidden, initiative, profile, attacks, damage, outByHand);
	}

	Combatant withHidden(boolean nowHidden) {
		return new Combatant(id, name, personId, portraitId, x, y, nowHidden, initiative, profile, attacks, damage, outByHand);
	}

	Combatant withInitiative(Integer score) {
		if (score != null && (score < LOWEST_SCORE || score > HIGHEST_SCORE)) {
			throw new InvalidInputException("That is not an initiative score.");
		}
		return new Combatant(id, name, personId, portraitId, x, y, hidden, score, profile, attacks, damage, outByHand);
	}

	/** Damage that puts someone out, or healing that brings them back, replaces what was decided by hand. */
	Combatant withDamage(String trackKey, int level) {
		var track = tracks().stream().filter(other -> other.key().equals(trackKey)).findFirst()
				.orElseThrow(() -> new InvalidInputException(player() ? "Players keep track of their own damage." : name + " cannot be hurt that way."));
		if (level < 0 || level > track.levels().size()) {
			throw new InvalidInputException("%s goes from 0 to %d.".formatted(track.label(), track.levels().size()));
		}
		var newDamage = new HashMap<>(damage);
		newDamage.put(trackKey, level);
		var hurt = new Combatant(id, name, personId, portraitId, x, y, hidden, initiative, profile, attacks, Map.copyOf(newDamage), outByHand);
		return hurt.outByDamage() == outByDamage() ? hurt : hurt.decidedByDamage();
	}

	Combatant withOut(boolean nowOut) {
		return nowOut == outByDamage() ? decidedByDamage()
				: new Combatant(id, name, personId, portraitId, x, y, hidden, initiative, profile, attacks, damage, nowOut);
	}

	private Combatant decidedByDamage() {
		return new Combatant(id, name, personId, portraitId, x, y, hidden, initiative, profile, attacks, damage, null);
	}

	private boolean outByDamage() {
		return tracks().stream().anyMatch(track -> damageOn(track) > 0 && damageOn(track) >= track.outAt());
	}

	private int damageOn(DamageTrack track) {
		return damage.getOrDefault(track.key(), 0);
	}

	private List<DamageTrack> tracks() {
		return profile == null ? List.of() : profile.tracks();
	}
}
