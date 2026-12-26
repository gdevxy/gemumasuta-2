package ch.gdevxy.gemumasuta.play.application;

import ch.gdevxy.gemumasuta.play.domain.Battle;
import ch.gdevxy.gemumasuta.play.domain.Combatant;
import ch.gdevxy.gemumasuta.play.domain.Condition;
import ch.gdevxy.gemumasuta.play.domain.Side;
import ch.gdevxy.gemumasuta.ruleset.CombatProfile;
import ch.gdevxy.gemumasuta.script.BattleMap;
import ch.gdevxy.gemumasuta.world.WorldView.Attack;
import java.util.List;
import java.util.Map;
import java.util.UUID;

/** What the game master sees. Mirrors {@code Battle} in frontend/src/api/contract.ts. */
public record BattleView(UUID id, UUID eveningId, UUID sceneId, String tableCode, int round, UUID turnOf, BattleMap map,
		List<CombatantView> combatants, Side nextSide, int pool) {

	public record CombatantView(UUID id, String name, UUID personId, int x, int y, boolean hidden, Integer initiative,
			CombatProfile profile, List<Attack> attacks, Map<String, Integer> damage, boolean out, Condition condition, int space,
			List<String> marks, boolean hadTheirTurn) {

		private static CombatantView of(Combatant combatant, boolean hadTheirTurn) {
			return new CombatantView(combatant.id(), combatant.name(), combatant.personId(), combatant.x(), combatant.y(),
					combatant.hidden(), combatant.initiative(), combatant.profile(), combatant.attacks(), combatant.damage(),
					combatant.out(), combatant.condition(), combatant.space(), combatant.marks(), hadTheirTurn);
		}
	}

	static BattleView of(Battle battle) {
		return new BattleView(battle.id(), battle.evening(), battle.scene(), battle.tableCode(), battle.round(), battle.turnOf(),
				battle.map(), battle.inTurnOrder().stream()
						.map(combatant -> CombatantView.of(combatant, battle.hadTheirTurn().contains(combatant.id()))).toList(),
				battle.nextSide(), battle.pool());
	}
}
