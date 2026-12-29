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
 * @param grave null in fights stored before there were two kinds of damage
 */
record StoredCombatant(UUID id, String name, UUID personId, UUID portraitId, int x, int y, boolean hidden, Integer initiative,
		Profile profile, List<Attack> attacks, Map<String, Integer> damage, Boolean outByHand, List<String> marks, Side side, UUID playerId,
		Map<String, Integer> grave) {

	static StoredCombatant of(Combatant combatant) {
		return new StoredCombatant(combatant.id(), combatant.name(), combatant.personId(), combatant.portraitId(), combatant.x(),
				combatant.y(), combatant.hidden(), combatant.initiative(), combatant.profile() == null ? null : Profile.of(combatant.profile()),
				combatant.attacks().stream().map(attack -> new Attack(attack.name(), attack.effect())).toList(),
				combatant.damage(), combatant.outByHand(), combatant.marks(), combatant.side(), combatant.playerId(), combatant.grave());
	}

	Combatant toCombatant() {
		return new Combatant(id, name, personId, playerId, portraitId, x, y, hidden, initiative, profile == null ? null : profile.toProfile(),
				Missing.toList(attacks, attack -> new WorldView.Attack(attack.name, attack.effect)), Missing.toMap(damage), Missing.toMap(grave), outByHand,
				Missing.toList(marks),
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
					profile.tracks().stream().map(Track::of).toList(),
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

	/**
	 * @param badlyHurtAt null in fights stored when that was the same for every game
	 * @param grades null with only one kind of damage, and in fights stored before there were two
	 * @param decides null in fights stored when every track did
	 */
	record Track(String key, String label, List<String> levels, int outAt, Integer badlyHurtAt, Grades grades, Boolean decides) {

		static Track of(CombatProfile.DamageTrack track) {
			return new Track(track.key(), track.label(), track.levels(), track.outAt(), track.badlyHurtAt(),
					track.grades() == null ? null : Grades.of(track.grades()), track.decides());
		}

		CombatProfile.DamageTrack toTrack() {
			return new CombatProfile.DamageTrack(key, label, Missing.toList(levels), outAt,
					Objects.requireNonNullElseGet(badlyHurtAt, () -> Math.ceilDiv(outAt * 3, 5)),
					grades == null ? null : grades.toGrades(), !Boolean.FALSE.equals(decides));
		}
	}

	record Grades(String lighter, String graver, boolean lighterHalved) {

		static Grades of(CombatProfile.Grades grades) {
			return new Grades(grades.lighter(), grades.graver(), grades.lighterHalved());
		}

		CombatProfile.Grades toGrades() {
			return new CombatProfile.Grades(lighter, graver, lighterHalved);
		}
	}

	record Initiative(int base, int dice, Integer sides) {
	}

	record Derived(String label, String value) {
	}
}
