package ch.gdevxy.gemumasuta.play.adapter.out.persistence;

import ch.gdevxy.gemumasuta.play.domain.Battle;
import ch.gdevxy.gemumasuta.play.domain.Combatant;
import ch.gdevxy.gemumasuta.ruleset.CombatProfile;
import ch.gdevxy.gemumasuta.ruleset.GameKey;
import ch.gdevxy.gemumasuta.ruleset.GameSystem.TurnOrder;
import ch.gdevxy.gemumasuta.script.SessionView.BattleMap;
import ch.gdevxy.gemumasuta.world.WorldView.Attack;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;

record StoredBattle(UUID scene, GameKey game, TurnOrder turnOrder, BattleMap map, List<StoredCombatant> combatants,
		Set<UUID> hadTheirTurn, UUID turnOf, int round) {

	static StoredBattle of(Battle.State state) {
		return new StoredBattle(state.scene(), state.game(), state.turnOrder(), state.map(),
				state.combatants().stream().map(StoredCombatant::of).toList(), state.hadTheirTurn(), state.turnOf(), state.round());
	}

	Battle.State toState() {
		return new Battle.State(scene, game, turnOrder, map, combatants.stream().map(StoredCombatant::toCombatant).toList(),
				hadTheirTurn, turnOf, round);
	}

	record StoredCombatant(UUID id, String name, UUID personId, UUID portraitId, int x, int y, boolean hidden, Integer initiative,
			CombatProfile profile, List<Attack> attacks, Map<String, Integer> damage, Boolean outByHand) {

		static StoredCombatant of(Combatant combatant) {
			return new StoredCombatant(combatant.id(), combatant.name(), combatant.personId(), combatant.portraitId(), combatant.x(),
					combatant.y(), combatant.hidden(), combatant.initiative(), combatant.profile(), combatant.attacks(),
					combatant.damage(), combatant.outByHand());
		}

		Combatant toCombatant() {
			return new Combatant(id, name, personId, portraitId, x, y, hidden, initiative, profile, attacks, damage, outByHand);
		}
	}
}
