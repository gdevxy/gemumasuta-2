package ch.gdevxy.gemumasuta.play.adapter.out.persistence;

import ch.gdevxy.gemumasuta.play.domain.Combatant;
import ch.gdevxy.gemumasuta.ruleset.CombatProfile;
import ch.gdevxy.gemumasuta.world.WorldView;
import java.util.List;
import java.util.Map;
import java.util.UUID;

record StoredCombatant(UUID id, String name, UUID personId, UUID portraitId, int x, int y, boolean hidden, Integer initiative,
		Profile profile, List<Attack> attacks, Map<String, Integer> damage, Boolean outByHand) {

	static StoredCombatant of(Combatant combatant) {
		return new StoredCombatant(combatant.id(), combatant.name(), combatant.personId(), combatant.portraitId(), combatant.x(),
				combatant.y(), combatant.hidden(), combatant.initiative(), combatant.profile() == null ? null : Profile.of(combatant.profile()),
				combatant.attacks().stream().map(attack -> new Attack(attack.name(), attack.effect())).toList(),
				combatant.damage(), combatant.outByHand());
	}

	Combatant toCombatant() {
		return new Combatant(id, name, personId, portraitId, x, y, hidden, initiative, profile == null ? null : profile.toProfile(),
				Missing.toList(attacks, attack -> new WorldView.Attack(attack.name, attack.effect)), Missing.toMap(damage), outByHand);
	}

	record Attack(String name, String effect) {
	}

	record Profile(List<Track> tracks, Initiative initiative, List<Derived> numbers) {

		static Profile of(CombatProfile profile) {
			var initiative = profile.initiative();
			return new Profile(
					profile.tracks().stream().map(track -> new Track(track.key(), track.label(), track.levels(), track.outAt())).toList(),
					initiative == null ? null : new Initiative(initiative.base(), initiative.dice()),
					profile.numbers().stream().map(number -> new Derived(number.label(), number.value())).toList());
		}

		CombatProfile toProfile() {
			return new CombatProfile(
					Missing.toList(tracks, track -> new CombatProfile.DamageTrack(track.key, track.label, Missing.toList(track.levels), track.outAt)),
					initiative == null ? null : new CombatProfile.Initiative(initiative.base, initiative.dice),
					Missing.toList(numbers, number -> new CombatProfile.Derived(number.label, number.value)));
		}
	}

	record Track(String key, String label, List<String> levels, int outAt) {
	}

	record Initiative(int base, int dice) {
	}

	record Derived(String label, String value) {
	}
}
