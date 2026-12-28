package ch.gdevxy.gemumasuta.play.adapter.out.persistence;

import ch.gdevxy.gemumasuta.play.domain.Combatant;
import ch.gdevxy.gemumasuta.play.domain.Side;
import ch.gdevxy.gemumasuta.ruleset.CombatProfile;
import ch.gdevxy.gemumasuta.world.WorldView;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.UUID;

/**
 * @param side null in fights stored before anybody could fight alongside the players
 * @param playerId null for everybody of the story, and for players in fights stored before they had an id
 */
record StoredCombatant(UUID id, String name, UUID personId, UUID portraitId, int x, int y, boolean hidden, Integer initiative,
		Profile profile, List<Attack> attacks, Map<String, Integer> damage, Boolean outByHand, List<String> marks, Side side, UUID playerId) {

	static StoredCombatant of(Combatant combatant) {
		return new StoredCombatant(combatant.id(), combatant.name(), combatant.personId(), combatant.portraitId(), combatant.x(),
				combatant.y(), combatant.hidden(), combatant.initiative(), combatant.profile() == null ? null : Profile.of(combatant.profile()),
				combatant.attacks().stream().map(attack -> new Attack(attack.name(), attack.effect())).toList(),
				combatant.damage(), combatant.outByHand(), combatant.marks(), combatant.side(), combatant.playerId());
	}

	Combatant toCombatant() {
		return new Combatant(id, name, personId, playerId, portraitId, x, y, hidden, initiative, profile == null ? null : profile.toProfile(),
				Missing.toList(attacks, attack -> new WorldView.Attack(attack.name, attack.effect)), Missing.toMap(damage), outByHand, Missing.toList(marks),
				side == null ? usualSide() : side);
	}

	private Side usualSide() {
		return personId == null ? Side.PLAYERS : Side.FOES;
	}

	record Attack(String name, String effect) {
	}

	record Profile(List<Track> tracks, Initiative initiative, List<Derived> numbers, Integer space, Boolean squad) {

		static Profile of(CombatProfile profile) {
			var initiative = profile.initiative();
			return new Profile(
					profile.tracks().stream().map(track -> new Track(track.key(), track.label(), track.levels(), track.outAt(), track.badlyHurtAt())).toList(),
					initiative == null ? null : new Initiative(initiative.base(), initiative.dice(), initiative.sides()),
					profile.numbers().stream().map(number -> new Derived(number.label(), number.value())).toList(), profile.space(), profile.squad());
		}

		CombatProfile toProfile() {
			return new CombatProfile(
					Missing.toList(tracks, Track::toTrack),
					initiative == null ? null : new CombatProfile.Initiative(initiative.base, initiative.dice, Objects.requireNonNullElse(initiative.sides, 6), false),
					Missing.toList(numbers, number -> new CombatProfile.Derived(number.label, number.value)), Objects.requireNonNullElse(space, 1), Boolean.TRUE.equals(squad));
		}
	}

	/** @param badlyHurtAt null in fights stored when that was the same for every game */
	record Track(String key, String label, List<String> levels, int outAt, Integer badlyHurtAt) {

		CombatProfile.DamageTrack toTrack() {
			return new CombatProfile.DamageTrack(key, label, Missing.toList(levels), outAt,
					Objects.requireNonNullElseGet(badlyHurtAt, () -> Math.ceilDiv(outAt * 3, 5)));
		}
	}

	record Initiative(int base, int dice, Integer sides) {
	}

	record Derived(String label, String value) {
	}
}
