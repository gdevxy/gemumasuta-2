package ch.gdevxy.gemumasuta.play.application;

import ch.gdevxy.gemumasuta.play.domain.Area;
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

/**
 * What the game master sees. Mirrors {@code Battle} in frontend/src/api/contract.ts.
 *
 * @param undo what can be taken back, or null when nothing happened yet
 */
public record BattleView(UUID id, UUID eveningId, UUID sceneId, String tableCode, int round, UUID turnOf, BattleMap map,
		List<CombatantView> combatants, Side nextSide, int pool,
		List<Area> areas, String undo) {

	/**
	 * @param portraitId of a player. Everybody else has theirs in the story
	 * @param grave how much of the damage is of the graver kind, only for tracks that know two
	 */
	public record CombatantView(UUID id, String name, UUID personId, Side side, int x, int y, boolean hidden, Integer initiative,
			CombatProfile profile, List<Attack> attacks, Map<String, Integer> damage, boolean out, Condition condition, int space,
			List<String> marks, boolean hadTheirTurn, UUID portraitId, Map<String, Integer> grave) {

		private static CombatantView of(Combatant combatant, boolean hadTheirTurn) {
			return new CombatantView(combatant.id(), combatant.name(), combatant.personId(), combatant.side(), combatant.x(), combatant.y(),
					combatant.hidden(), combatant.initiative(), combatant.profile(), combatant.attacks(), combatant.damage(),
					combatant.out(), combatant.condition(), combatant.space(), combatant.marks(), hadTheirTurn,
					combatant.player() ? combatant.portraitId() : null, combatant.grave());
		}
	}

	static BattleView of(Battle battle, String undo) {
		return new BattleView(battle.id(), battle.evening(), battle.scene(), battle.tableCode(), battle.round(), battle.turnOf(),
				battle.map(), battle.inTurnOrder().stream()
						.map(combatant -> CombatantView.of(combatant, battle.hadTheirTurn().contains(combatant.id()))).toList(),
				battle.nextSide(), battle.pool(), List.copyOf(battle.areas()), undo);
	}
}
