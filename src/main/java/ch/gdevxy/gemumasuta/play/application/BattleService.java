package ch.gdevxy.gemumasuta.play.application;

import ch.gdevxy.gemumasuta.play.EveningView;
import ch.gdevxy.gemumasuta.play.domain.Area;
import ch.gdevxy.gemumasuta.play.domain.Battle;
import ch.gdevxy.gemumasuta.play.domain.BattleHistory;
import ch.gdevxy.gemumasuta.play.domain.BattleRepository;
import ch.gdevxy.gemumasuta.play.domain.Dice;
import ch.gdevxy.gemumasuta.play.domain.Evening;
import ch.gdevxy.gemumasuta.play.domain.EveningRepository;
import ch.gdevxy.gemumasuta.play.domain.Harm;
import ch.gdevxy.gemumasuta.play.domain.Muster;
import ch.gdevxy.gemumasuta.play.domain.Side;
import ch.gdevxy.gemumasuta.play.domain.Step;
import ch.gdevxy.gemumasuta.ruleset.GameKey;
import ch.gdevxy.gemumasuta.ruleset.Rulesets;
import ch.gdevxy.gemumasuta.script.PieceState;
import ch.gdevxy.gemumasuta.shared.GmId;
import ch.gdevxy.gemumasuta.shared.InvalidInputException;
import ch.gdevxy.gemumasuta.shared.NotFoundException;
import ch.gdevxy.gemumasuta.shared.StaleVersionException;
import ch.gdevxy.gemumasuta.world.CampaignId;
import ch.gdevxy.gemumasuta.world.Worlds;
import java.util.Map;
import java.util.UUID;
import java.util.function.Function;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@Transactional
@RequiredArgsConstructor
public class BattleService {

	private final Worlds worlds;
	private final Stories stories;
	private final Rulesets rulesets;
	private final Dice dice;
	private final EveningRepository evenings;
	private final BattleRepository battles;
	private final BattleHistory history;
	private final TableAnnouncer tables;
	private final EveningViews views;
	private final Diary diary;

	public BattleView start(GmId gm, UUID eveningId, UUID sceneId) {
		var evening = lockEvening(gm, eveningId);
		if (evening.battle() != null) {
			return view(running(gm, evening.battle(), sceneId));
		}
		var story = stories.of(gm, evening.session());
		var scene = story.scene(sceneId);
		var game = story.world().campaign().game();
		var battle = musterOf(game).begin(evening, scene, story);
		evening.fight(battle, scene);
		battles.add(battle);
		evenings.update(evening);
		diary.played(evening);
		return view(battle);
	}

	@Transactional(readOnly = true)
	public BattleView view(GmId gm, UUID id) {
		return battles.find(gm, id).filter(battle -> !battle.ended()).map(this::view).orElseThrow(BattleService::noBattle);
	}

	@Transactional(readOnly = true)
	public TableState table(String code) {
		return battles.findRunning(code).map(battle -> new TableState(battle.version(), battle.asPlayersSeeIt()))
				.orElseThrow(() -> new NotFoundException("Table"));
	}

	public BattleView move(GmId gm, UUID id, UUID who, int x, int y) {
		return change(gm, id, battle -> {
			battle.move(who, x, y);
			return battle.nameOf(who) + " moved";
		});
	}

	public BattleView setInitiative(GmId gm, UUID id, UUID who, Integer score) {
		return change(gm, id, battle -> {
			battle.setInitiative(who, score);
			return "Initiative of " + battle.nameOf(who);
		});
	}

	public BattleView damage(GmId gm, UUID id, UUID who, String track, int level) {
		return change(gm, id, battle -> {
			battle.damage(who, track, level);
			return "Damage to " + battle.nameOf(who);
		});
	}

	public BattleView hurt(GmId gm, UUID id, String track, Map<UUID, Integer> blows, Harm harm, boolean byArea) {
		return change(gm, id, battle -> {
			if (byArea) {
				battle.hurtOnly(track, blows, harm);
			} else {
				battle.hurt(track, blows, harm);
			}
			return nameOf(track, blows, harm, battle);
		});
	}

	private static String nameOf(String track, Map<UUID, Integer> blows, Harm harm, Battle battle) {
		var somebody = blows.keySet().stream().findFirst();
		var who = blows.size() == 1 ? battle.nameOf(somebody.orElseThrow()) : "%d at once".formatted(blows.size());
		var kind = somebody.flatMap(one -> battle.kindOf(one, track, harm)).map(name -> ": " + name).orElse("");
		if (harm == Harm.SPENT && somebody.isPresent()) {
			return "%s spent by %s%s".formatted(battle.labelOf(somebody.get(), track), who, kind);
		}
		var deed = blows.values().stream().allMatch(amount -> amount < 0) ? "Healing" : "Damage";
		return "%s to %s%s".formatted(deed, who, kind);
	}

	public BattleView mark(GmId gm, UUID id, UUID who, String mark, boolean on) {
		return change(gm, id, battle -> {
			battle.mark(who, mark, on);
			return "%s: %s%s".formatted(battle.nameOf(who), mark.strip(), on ? "" : " ended");
		});
	}

	public BattleView setPool(GmId gm, UUID id, int left) {
		return change(gm, id, battle -> {
			var before = battle.pool();
			battle.setPool(left);
			return left < before ? "%d spent".formatted(before - left) : "%d gained".formatted(left - before);
		});
	}

	/** Somebody from the story comes into the fight that is going on. */
	public BattleView join(GmId gm, UUID id, UUID personId, String name, Side side) {
		var evening = lockEvening(gm, battles.find(gm, id).orElseThrow(BattleService::noBattle).evening());
		var person = stories.of(gm, evening.session()).findPerson(personId).orElseThrow(() -> new NotFoundException("Person"));
		return change(gm, id, battle -> {
			var latecomer = musterOf(battle.game()).latecomer(person, name, side, battle);
			battle.join(latecomer);
			return latecomer.name() + " joined";
		});
	}

	public BattleView leave(GmId gm, UUID id, UUID who) {
		return change(gm, id, battle -> {
			var name = battle.nameOf(who);
			battle.leave(who);
			return name + " left the map";
		});
	}

	public BattleView takeSide(GmId gm, UUID id, UUID who, Side side) {
		return change(gm, id, battle -> {
			battle.takeSide(who, side);
			return battle.nameOf(who) + " changed sides";
		});
	}

	public BattleView setOut(GmId gm, UUID id, UUID who, boolean out) {
		return change(gm, id, battle -> {
			battle.setOut(who, out);
			return battle.nameOf(who) + (out ? " out of the fight" : " back in");
		});
	}

	public BattleView hide(GmId gm, UUID id, UUID who, boolean hidden) {
		return change(gm, id, battle -> {
			battle.hide(who, hidden);
			return battle.nameOf(who) + (hidden ? " hidden" : " revealed");
		});
	}

	public BattleView changeThing(GmId gm, UUID id, int index, PieceState state) {
		return change(gm, id, battle -> {
			battle.changeThing(index, state);
			return "Change to the place";
		});
	}

	public BattleView setUnexplored(GmId gm, UUID id, int room, boolean unexplored) {
		return change(gm, id, battle -> {
			battle.setUnexplored(room, unexplored);
			return unexplored ? "Room made dark" : "Room shown";
		});
	}

	public BattleView lay(GmId gm, UUID id, Area area) {
		return change(gm, id, battle -> {
			battle.lay(area);
			return area.name().strip() + (area.id() == null ? " left on the map" : " moved");
		});
	}

	public BattleView lift(GmId gm, UUID id, UUID area) {
		return change(gm, id, battle -> {
			var name = battle.nameOfArea(area);
			battle.lift(area);
			return name + " taken off the map";
		});
	}

	public BattleView nextTurn(GmId gm, UUID id) {
		return change(gm, id, battle -> {
			battle.nextTurn();
			return turn(battle);
		});
	}

	public BattleView giveTurnTo(GmId gm, UUID id, UUID who) {
		return change(gm, id, battle -> {
			battle.giveTurnTo(who);
			return turn(battle);
		});
	}

	private static String turn(Battle battle) {
		return battle.turnOf() == null ? "Next turn" : "Turn of " + battle.nameOf(battle.turnOf());
	}

	/**
	 * Takes back the latest step, and the one before when it is asked again.
	 *
	 * @param expected what the game master means to take back, which another device may have overtaken
	 */
	public BattleView undo(GmId gm, UUID id, String expected) {
		var battle = lockRunning(gm, id);
		var step = history.latest(id).orElseThrow(() -> new InvalidInputException("There is nothing to undo."));
		if (!step.what().equals(expected)) {
			throw new StaleVersionException("Fight");
		}
		battle.takeBack(step.before());
		history.remove(id, step);
		return store(battle);
	}

	/**
	 * Shows the players in running fights as they look now. It is no step of the fight, so there is nothing to take back.
	 * The campaign is read once the fights are held, so whoever comes last brings the newest portraits.
	 */
	public void portray(CampaignId campaign) {
		battles.lockRunning(campaign).forEach(battle -> {
			battle.portray(worlds.view(battle.owner(), campaign).campaign().party());
			battles.update(battle);
			tables.changed(battle);
		});
	}

	/** The evening is locked before the battle, in the same order as everywhere else. */
	public EveningView end(GmId gm, UUID id, String ending) {
		var evening = lockEvening(gm, battles.find(gm, id).orElseThrow(BattleService::noBattle).evening());
		var battle = lock(gm, id);
		if (battle.end()) {
			evening.endFight(ending);
			battles.update(battle);
			history.clear(id);
			evenings.update(evening);
			diary.played(evening);
			tables.closed(battle);
		}
		return views.of(evening, stories.of(gm, evening.session()));
	}

	private Muster musterOf(GameKey game) {
		return new Muster(rulesets.get(game), person -> rulesets.combatProfile(game, person.sheet()), dice);
	}

	/** @param command answers what it did, for the game master who wants to take it back */
	private BattleView change(GmId gm, UUID id, Function<Battle, String> command) {
		var battle = lockRunning(gm, id);
		var before = battle.state();
		var deed = command.apply(battle);
		if (!before.equals(battle.state())) {
			history.add(id, new Step(battle.version(), deed, before));
		}
		return store(battle);
	}

	private BattleView store(Battle battle) {
		battles.update(battle);
		tables.changed(battle);
		return view(battle);
	}

	private BattleView view(Battle battle) {
		return BattleView.of(battle, history.latestDeed(battle.id()).orElse(null));
	}

	private Battle lockRunning(GmId gm, UUID id) {
		var battle = lock(gm, id);
		if (battle.ended()) {
			throw noBattle();
		}
		return battle;
	}

	private Battle running(GmId gm, UUID id, UUID sceneId) {
		var battle = battles.find(gm, id).orElseThrow(BattleService::noBattle);
		if (!battle.scene().equals(sceneId)) {
			throw new InvalidInputException("Another fight is still going on. End it first.");
		}
		return battle;
	}

	private Evening lockEvening(GmId gm, UUID id) {
		return evenings.lock(gm, id).orElseThrow(EveningService::noEvening);
	}

	private Battle lock(GmId gm, UUID id) {
		return battles.lock(gm, id).orElseThrow(BattleService::noBattle);
	}

	private static NotFoundException noBattle() {
		return new NotFoundException("Fight");
	}
}
