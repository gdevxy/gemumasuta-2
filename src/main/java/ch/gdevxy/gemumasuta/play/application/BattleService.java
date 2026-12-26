package ch.gdevxy.gemumasuta.play.application;

import ch.gdevxy.gemumasuta.play.EveningView;
import ch.gdevxy.gemumasuta.play.domain.Battle;
import ch.gdevxy.gemumasuta.play.domain.BattleRepository;
import ch.gdevxy.gemumasuta.play.domain.Dice;
import ch.gdevxy.gemumasuta.play.domain.Evening;
import ch.gdevxy.gemumasuta.play.domain.EveningRepository;
import ch.gdevxy.gemumasuta.play.domain.Muster;
import ch.gdevxy.gemumasuta.ruleset.GameKey;
import ch.gdevxy.gemumasuta.ruleset.Rulesets;
import ch.gdevxy.gemumasuta.script.PieceState;
import ch.gdevxy.gemumasuta.shared.GmId;
import ch.gdevxy.gemumasuta.shared.InvalidInputException;
import ch.gdevxy.gemumasuta.shared.NotFoundException;
import java.util.Map;
import java.util.UUID;
import java.util.function.Consumer;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@Transactional
@RequiredArgsConstructor
public class BattleService {

	private final Stories stories;
	private final Rulesets rulesets;
	private final Dice dice;
	private final EveningRepository evenings;
	private final BattleRepository battles;
	private final TableAnnouncer tables;
	private final EveningViews views;

	public BattleView start(GmId gm, UUID eveningId, UUID sceneId) {
		var evening = lockEvening(gm, eveningId);
		if (evening.battle() != null) {
			return BattleView.of(running(gm, evening.battle(), sceneId));
		}
		var story = stories.of(gm, evening.session());
		var scene = story.scene(sceneId);
		var game = story.world().campaign().game();
		var battle = musterOf(game).begin(evening, scene, story);
		evening.fight(battle, scene);
		battles.add(battle);
		evenings.update(evening);
		return BattleView.of(battle);
	}

	@Transactional(readOnly = true)
	public BattleView view(GmId gm, UUID id) {
		return battles.find(gm, id).filter(battle -> !battle.ended()).map(BattleView::of).orElseThrow(BattleService::noBattle);
	}

	@Transactional(readOnly = true)
	public TableState table(String code) {
		return battles.findRunning(code).map(battle -> new TableState(battle.version(), battle.asPlayersSeeIt()))
				.orElseThrow(() -> new NotFoundException("Table"));
	}

	public BattleView move(GmId gm, UUID id, UUID who, int x, int y) {
		return change(gm, id, battle -> battle.move(who, x, y));
	}

	public BattleView setInitiative(GmId gm, UUID id, UUID who, Integer score) {
		return change(gm, id, battle -> battle.setInitiative(who, score));
	}

	public BattleView damage(GmId gm, UUID id, UUID who, String track, int level) {
		return change(gm, id, battle -> battle.damage(who, track, level));
	}

	public BattleView hurt(GmId gm, UUID id, String track, Map<UUID, Integer> blows) {
		return change(gm, id, battle -> battle.hurt(track, blows));
	}

	public BattleView mark(GmId gm, UUID id, UUID who, String mark, boolean on) {
		return change(gm, id, battle -> battle.mark(who, mark, on));
	}

	public BattleView setPool(GmId gm, UUID id, int left) {
		return change(gm, id, battle -> battle.setPool(left));
	}

	/** Somebody from the story comes into the fight that is going on. */
	public BattleView join(GmId gm, UUID id, UUID personId, String name) {
		var evening = lockEvening(gm, battles.find(gm, id).orElseThrow(BattleService::noBattle).evening());
		var person = stories.of(gm, evening.session()).findPerson(personId).orElseThrow(() -> new NotFoundException("Person"));
		return change(gm, id, battle -> battle.join(musterOf(battle.game()).latecomer(person, name, battle)));
	}

	public BattleView leave(GmId gm, UUID id, UUID who) {
		return change(gm, id, battle -> battle.leave(who));
	}

	public BattleView setOut(GmId gm, UUID id, UUID who, boolean out) {
		return change(gm, id, battle -> battle.setOut(who, out));
	}

	public BattleView hide(GmId gm, UUID id, UUID who, boolean hidden) {
		return change(gm, id, battle -> battle.hide(who, hidden));
	}

	public BattleView changeThing(GmId gm, UUID id, int index, PieceState state) {
		return change(gm, id, battle -> battle.changeThing(index, state));
	}

	public BattleView setUnexplored(GmId gm, UUID id, int room, boolean unexplored) {
		return change(gm, id, battle -> battle.setUnexplored(room, unexplored));
	}

	public BattleView nextTurn(GmId gm, UUID id) {
		return change(gm, id, Battle::nextTurn);
	}

	public BattleView giveTurnTo(GmId gm, UUID id, UUID who) {
		return change(gm, id, battle -> battle.giveTurnTo(who));
	}

	/** The evening is locked before the battle, in the same order as everywhere else. */
	public EveningView end(GmId gm, UUID id, String ending) {
		var evening = lockEvening(gm, battles.find(gm, id).orElseThrow(BattleService::noBattle).evening());
		var battle = lock(gm, id);
		if (battle.end()) {
			evening.endFight(ending);
			battles.update(battle);
			evenings.update(evening);
			tables.closed(battle);
		}
		return views.of(evening, stories.of(gm, evening.session()));
	}

	private Muster musterOf(GameKey game) {
		return new Muster(rulesets.get(game), person -> rulesets.combatProfile(game, person.sheet()), dice);
	}

	private BattleView change(GmId gm, UUID id, Consumer<Battle> command) {
		var battle = lock(gm, id);
		if (battle.ended()) {
			throw noBattle();
		}
		command.accept(battle);
		battles.update(battle);
		tables.changed(battle);
		return BattleView.of(battle);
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
