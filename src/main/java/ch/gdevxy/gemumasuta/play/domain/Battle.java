package ch.gdevxy.gemumasuta.play.domain;

import ch.gdevxy.gemumasuta.ruleset.GameKey;
import ch.gdevxy.gemumasuta.ruleset.GameSystem;
import ch.gdevxy.gemumasuta.ruleset.GameSystem.TurnOrder;
import ch.gdevxy.gemumasuta.script.BattleMap;
import ch.gdevxy.gemumasuta.script.Spot;
import ch.gdevxy.gemumasuta.shared.GmId;
import ch.gdevxy.gemumasuta.shared.InvalidInputException;
import ch.gdevxy.gemumasuta.shared.NotFoundException;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashSet;
import java.util.List;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;
import java.util.function.UnaryOperator;
import java.util.stream.Stream;
import lombok.Getter;
import lombok.experimental.Accessors;

/** A fight on its battleground. It keeps the map it started with, whatever happens to the script meanwhile. */
@Getter
@Accessors(fluent = true)
public final class Battle {

	private static final Comparator<Combatant> HIGHEST_FIRST =
			Comparator.comparing(Combatant::initiative, Comparator.nullsLast(Comparator.reverseOrder()));

	private final UUID id;
	private final GmId owner;
	private final UUID evening;
	private final String tableCode;
	private final UUID scene;
	private final GameKey game;
	private final TurnOrder turnOrder;
	private final BattleMap map;
	private final List<Combatant> combatants;
	private final Set<UUID> hadTheirTurn;
	private UUID turnOf;
	private int round;
	private UUID lastSeenTurn;
	private int lastSeenRound;
	private boolean ended;
	private final long version;

	public Battle(UUID id, GmId owner, UUID evening, String tableCode, boolean ended, State state, long version) {
		this.id = id;
		this.owner = owner;
		this.evening = evening;
		this.tableCode = tableCode;
		this.ended = ended;
		this.scene = state.scene();
		this.game = state.game();
		this.turnOrder = state.turnOrder();
		this.map = state.map();
		this.combatants = new ArrayList<>(state.combatants());
		this.hadTheirTurn = new HashSet<>(state.hadTheirTurn());
		this.turnOf = state.turnOf();
		this.round = state.round();
		this.lastSeenTurn = state.lastSeenTurn();
		this.lastSeenRound = state.lastSeenRound();
		this.version = version;
	}

	static Battle begin(Evening evening, UUID scene, GameSystem game, BattleMap map, List<Combatant> combatants) {
		return new Battle(UUID.randomUUID(), evening.owner(), evening.id(), TableCode.unguessable(), false,
				new State(scene, game.key(), game.turnOrder(), map, combatants, Set.of(), null, 1, null, 1), 1);
	}

	public State state() {
		return new State(scene, game, turnOrder, map, List.copyOf(combatants), Set.copyOf(hadTheirTurn), turnOf, round, lastSeenTurn, lastSeenRound);
	}

	/** Highest initiative first and unknown scores last. Equal scores, and games without scores, keep players in front. */
	public List<Combatant> inTurnOrder() {
		return combatants.stream().sorted(HIGHEST_FIRST).toList();
	}

	public void move(UUID who, int x, int y) {
		var spot = new Spot(x, y);
		if (!map.contains(spot)) {
			throw new InvalidInputException("That is outside the map.");
		}
		change(who, combatant -> combatant.at(spot));
	}

	public void setInitiative(UUID who, Integer score) {
		if (turnOrder == TurnOrder.CALLED) {
			throw new InvalidInputException("In this game you decide who goes next, there is no initiative score.");
		}
		change(who, combatant -> combatant.withInitiative(score));
	}

	public void damage(UUID who, String track, int level) {
		change(who, combatant -> combatant.withDamage(track, level));
	}

	public void setOut(UUID who, boolean out) {
		change(who, combatant -> combatant.withOut(out));
	}

	public void hide(UUID who, boolean hidden) {
		change(who, combatant -> combatant.withHidden(hidden));
		noticeTurn();
	}

	/** Everyone still standing acts once per round, even when scores change in the middle of it. */
	public void nextTurn() {
		if (combatants.stream().allMatch(Combatant::out)) {
			turnOf = null;
			return;
		}
		giveTurnTo(waiting().findFirst().orElseGet(this::firstOfANewRound));
	}

	public void giveTurnTo(UUID who) {
		var chosen = find(who);
		if (turnOrder != TurnOrder.CALLED) {
			throw new InvalidInputException("In this game the initiative score decides who goes next.");
		}
		if (chosen.out()) {
			throw new InvalidInputException(chosen.name() + " is out of the fight.");
		}
		if (waiting().findAny().isEmpty()) {
			startNewRound();
		} else if (who.equals(turnOf)) {
			return;
		}
		giveTurnTo(chosen);
	}

	/** @return false when it had ended before */
	public boolean end() {
		var wasRunning = !ended;
		ended = true;
		return wasRunning;
	}

	public TableView asPlayersSeeIt() {
		var visible = combatants.stream().filter(combatant -> !combatant.hidden()).toList();
		var visibleTurn = visible.stream().map(Combatant::id).filter(id -> id.equals(lastSeenTurn)).findFirst().orElse(null);
		return new TableView(game, lastSeenRound, visibleTurn, map, visible.stream().map(Battle::token).toList());
	}

	private static TableView.Token token(Combatant combatant) {
		return new TableView.Token(combatant.id(), combatant.name(), combatant.x(), combatant.y(), combatant.player(),
				combatant.portraitId(), combatant.condition());
	}

	private Stream<Combatant> waiting() {
		return inTurnOrder().stream().filter(combatant -> !combatant.out() && !hadTheirTurn.contains(combatant.id()));
	}

	private Combatant firstOfANewRound() {
		startNewRound();
		return waiting().findFirst().orElseThrow();
	}

	private void startNewRound() {
		round++;
		hadTheirTurn.clear();
	}

	private void giveTurnTo(Combatant combatant) {
		turnOf = combatant.id();
		hadTheirTurn.add(combatant.id());
		noticeTurn();
	}

	/** Players go on seeing the last turn they could follow, so that nothing moves while someone hidden acts. */
	private void noticeTurn() {
		combatants.stream().filter(combatant -> combatant.id().equals(turnOf) && !combatant.hidden()).findFirst().ifPresent(_ -> {
			lastSeenTurn = turnOf;
			lastSeenRound = round;
		});
	}

	private void change(UUID who, UnaryOperator<Combatant> change) {
		var combatant = find(who);
		combatants.set(combatants.indexOf(combatant), change.apply(combatant));
	}

	private Combatant find(UUID who) {
		return Optional.ofNullable(who)
				.flatMap(id -> combatants.stream().filter(combatant -> combatant.id().equals(id)).findFirst())
				.orElseThrow(() -> new NotFoundException("Combatant"));
	}

	/**
	 * @param combatants players first, in the order they were written, which also settles equal scores
	 * @param lastSeenTurn whose turn players see, who may be hidden by now, or null when they saw nobody act yet
	 */
	public record State(UUID scene, GameKey game, TurnOrder turnOrder, BattleMap map, List<Combatant> combatants,
			Set<UUID> hadTheirTurn, UUID turnOf, int round, UUID lastSeenTurn, int lastSeenRound) {
	}
}
