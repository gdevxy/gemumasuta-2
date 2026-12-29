package ch.gdevxy.gemumasuta.play.domain;

import ch.gdevxy.gemumasuta.ruleset.GameKey;
import ch.gdevxy.gemumasuta.ruleset.GameSystem;
import ch.gdevxy.gemumasuta.ruleset.GameSystem.TurnOrder;
import ch.gdevxy.gemumasuta.script.BattleMap;
import ch.gdevxy.gemumasuta.script.PieceState;
import ch.gdevxy.gemumasuta.script.Spot;
import ch.gdevxy.gemumasuta.shared.GmId;
import ch.gdevxy.gemumasuta.shared.InvalidInputException;
import ch.gdevxy.gemumasuta.shared.NotFoundException;
import ch.gdevxy.gemumasuta.world.WorldView.PlayerView;
import java.util.ArrayList;
import java.util.Collection;
import java.util.Comparator;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;
import java.util.function.UnaryOperator;
import java.util.stream.Collectors;
import java.util.stream.Stream;
import lombok.Getter;
import lombok.experimental.Accessors;

/** A fight on its battleground. It keeps the map it started with, whatever happens to the script meanwhile. */
@Getter
@Accessors(fluent = true)
public final class Battle {

	private static final int FULLEST_POOL = 999;
	private static final int MOST_COMBATANTS = 60;
	private static final int MOST_AREAS = 20;
	private static final Comparator<Combatant> HIGHEST_FIRST =
			Comparator.comparing(Combatant::initiative, Comparator.nullsLast(Comparator.reverseOrder()));

	private final UUID id;
	private final GmId owner;
	private final UUID evening;
	private final String tableCode;
	private final UUID scene;
	private final GameKey game;
	private final TurnOrder turnOrder;
	private BattleMap map;
	private final List<Combatant> combatants;
	private final Set<UUID> hadTheirTurn;
	private UUID turnOf;
	private int round;
	private UUID lastSeenTurn;
	private int lastSeenRound;
	private Side firstSide;
	private int pool;
	private final List<Area> areas;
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
		this.combatants = new ArrayList<>();
		this.hadTheirTurn = new HashSet<>();
		this.areas = new ArrayList<>();
		this.version = version;
		returnTo(state);
	}

	/** Puts everything back as it was, also what the players know. */
	public void returnTo(State state) {
		map = state.map();
		replace(combatants, state.combatants());
		replace(hadTheirTurn, state.hadTheirTurn());
		turnOf = state.turnOf();
		round = state.round();
		lastSeenTurn = state.lastSeenTurn();
		lastSeenRound = state.lastSeenRound();
		firstSide = state.firstSide();
		pool = state.pool();
		replace(areas, state.areas());
	}

	/** Undoes what happened in the fight. A portrait that somebody got meanwhile is no part of it. */
	public void takeBack(State before) {
		var portraits = new HashMap<UUID, UUID>();
		combatants.stream().filter(Combatant::player).forEach(player -> portraits.put(player.id(), player.portraitId()));
		returnTo(before);
		combatants.replaceAll(one -> portraits.containsKey(one.id()) ? one.withPortrait(portraits.get(one.id())) : one);
	}

	/** Players look as they do in the campaign now. Whoever left it has no portrait any more. */
	public void portray(List<PlayerView> party) {
		var portraits = new HashMap<UUID, UUID>();
		party.forEach(player -> portraits.put(player.id(), player.portraitId()));
		combatants.replaceAll(one -> one.playerId() == null ? one : one.withPortrait(portraits.get(one.playerId())));
	}

	private static <T> void replace(Collection<T> items, Collection<T> others) {
		items.clear();
		items.addAll(others);
	}

	static Battle begin(Evening evening, UUID scene, GameSystem game, BattleMap map, List<Combatant> combatants) {
		var battle = new Battle(UUID.randomUUID(), evening.owner(), evening.id(), TableCode.unguessable(), false,
				new State(scene, game.key(), game.turnOrder(), map, combatants, Set.of(), null, 1, null, 1, null, 0, List.of()), 1);
		battle.lookAround();
		return battle;
	}

	public State state() {
		return new State(scene, game, turnOrder, map, List.copyOf(combatants), Set.copyOf(hadTheirTurn), turnOf, round, lastSeenTurn, lastSeenRound,
				firstSide, pool, List.copyOf(areas));
	}

	/** Highest initiative first and unknown scores last. Equal scores, and games without scores, keep players in front. */
	public List<Combatant> inTurnOrder() {
		return combatants.stream().sorted(HIGHEST_FIRST).toList();
	}

	public void move(UUID who, int x, int y) {
		var spot = new Spot(x, y);
		if (!spot.block(find(who).space()).allMatch(map::contains)) {
			throw new InvalidInputException("That is outside the map.");
		}
		change(who, combatant -> combatant.at(spot));
		lookAround();
	}

	public void changeThing(int index, PieceState state) {
		if (index < 0 || index >= map.pieces().size()) {
			throw new NotFoundException("Thing on the map");
		}
		if (!map.pieces().get(index).in(state).possible()) {
			throw new InvalidInputException("That cannot happen to it.");
		}
		map = map.withPiece(index, piece -> piece.in(state));
	}

	/** A room cannot go dark around a player who stands in it. */
	public void setUnexplored(int index, boolean unexplored) {
		if (index < 0 || index >= map.rooms().size()) {
			throw new NotFoundException("Room");
		}
		map = map.withRoom(index, room -> room.withUnexplored(unexplored));
		lookAround();
	}

	private void lookAround() {
		combatants.stream().filter(Combatant::player).forEach(player -> map = map.exploredAt(spotOf(player)));
		noticeTurn();
	}

	private boolean isVisible(Combatant combatant) {
		return !combatant.hidden() && combatant.squares().anyMatch(square -> !map.isUnexplored(square));
	}

	private static Spot spotOf(Combatant combatant) {
		return new Spot(combatant.x(), combatant.y());
	}

	public void setInitiative(UUID who, Integer score) {
		if (turnOrder != TurnOrder.INITIATIVE) {
			throw new InvalidInputException("In this game you decide who goes next, there is no initiative score.");
		}
		change(who, combatant -> combatant.withInitiative(score));
	}

	public void damage(UUID who, String track, int level) {
		change(who, combatant -> combatant.withDamage(track, level));
	}

	/** One blow for several people, or for nobody when one of them can't be hurt like that. */
	public void hurt(String track, Map<UUID, Integer> blows, Harm harm) {
		strikeOnwards(track, pointsOf(track, blows, harm), harm);
	}

	private void strikeOnwards(String track, Map<UUID, Integer> points, Harm harm) {
		var beyond = points.size() == 1 ? blowBeyond(track, points.entrySet().iterator().next(), harm) : Map.<UUID, Integer>of();
		strike(track, points, harm);
		if (!beyond.isEmpty()) {
			strikeOnwards(track, beyond, harm);
		}
	}

	/** Like a blow, but what is left of it stays with whoever it hit. An area hurts nobody outside. */
	public void hurtOnly(String track, Map<UUID, Integer> blows, Harm harm) {
		strike(track, pointsOf(track, blows, harm), harm);
	}

	private Map<UUID, Integer> pointsOf(String track, Map<UUID, Integer> blows, Harm harm) {
		return blows.entrySet().stream().collect(Collectors.toMap(Map.Entry::getKey, blow -> find(blow.getKey()).pointsOf(track, blow.getValue(), harm)));
	}

	private void strike(String track, Map<UUID, Integer> points, Harm harm) {
		var hurt = points.entrySet().stream().map(blow -> find(blow.getKey()).hurtBy(track, blow.getValue(), harm)).toList();
		hurt.forEach(combatant -> change(combatant.id(), _ -> combatant));
	}

	/** In a squad, what is left of a blow hits whoever stands nearest and can still take some. */
	private Map<UUID, Integer> blowBeyond(String track, Map.Entry<UUID, Integer> blow, Harm harm) {
		var target = find(blow.getKey());
		int left = target.tooMuch(track, blow.getValue(), harm);
		return left == 0 ? Map.of() : squadOf(target).filter(mate -> !mate.out() && mate.canTakeMore(track))
				.min(Comparator.comparingInt(target::distanceTo)).map(mate -> Map.of(mate.id(), left)).orElse(Map.of());
	}

	private Stream<Combatant> squadOf(Combatant combatant) {
		return combatants.stream().filter(combatant::sameSquadAs);
	}

	public void mark(UUID who, String mark, boolean on) {
		change(who, combatant -> combatant.withMark(mark, on));
	}

	public void setPool(int left) {
		if (left < 0 || left > FULLEST_POOL) {
			throw new InvalidInputException("That goes from 0 to " + FULLEST_POOL + ".");
		}
		pool = left;
	}

	public String nameOf(UUID who) {
		return find(who).name();
	}

	/** What the game calls that kind of damage, or nothing where there is only one. */
	public Optional<String> kindOf(UUID who, String track, Harm harm) {
		return find(who).kindOf(track, harm);
	}

	public String labelOf(UUID who, String track) {
		return find(who).labelOf(track);
	}

	/** Friends become enemies, and the other way round. */
	public void takeSide(UUID who, Side side) {
		change(who, combatant -> combatant.on(side));
	}

	/** Lays an area on the map, or moves the one with the same id. */
	public void lay(Area wanted) {
		var area = wanted.on(map);
		if (area.id().equals(wanted.id())) {
			areas.set(areas.indexOf(findArea(area.id())), area);
			return;
		}
		if (areas.size() >= MOST_AREAS) {
			throw new InvalidInputException("There are enough areas on this map.");
		}
		areas.add(area);
	}

	public void lift(UUID area) {
		areas.remove(findArea(area));
	}

	public String nameOfArea(UUID area) {
		return findArea(area).name();
	}

	private Area findArea(UUID id) {
		return areas.stream().filter(area -> area.id().equals(id)).findFirst().orElseThrow(() -> new NotFoundException("Area"));
	}

	public void join(Combatant latecomer) {
		if (combatants.size() >= MOST_COMBATANTS) {
			throw new InvalidInputException("There are enough people in this fight.");
		}
		combatants.add(latecomer);
	}

	/** Players stay: they are out of the fight at most. */
	public void leave(UUID who) {
		var leaving = find(who);
		if (leaving.player()) {
			throw new InvalidInputException("Players stay in the fight.");
		}
		combatants.remove(leaving);
		hadTheirTurn.remove(who);
		if (who.equals(turnOf)) {
			turnOf = null;
		}
	}

	/** Whose side is next where sides take turns, or null when that is open. Nobody has to keep to it. */
	public Side nextSide() {
		if (turnOrder != TurnOrder.SIDES || turnOf == null) {
			return null;
		}
		var open = waiting().map(Combatant::side).collect(Collectors.toSet());
		if (open.isEmpty()) {
			return firstSide;
		}
		var other = find(turnOf).side().other();
		return open.contains(other) ? other : other.other();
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
		if (turnOrder == TurnOrder.INITIATIVE) {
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
		var visible = combatants.stream().filter(this::isVisible).toList();
		var visibleTurn = visible.stream().map(Combatant::id).filter(id -> id.equals(lastSeenTurn)).findFirst().orElse(null);
		return new TableView(game, lastSeenRound, visibleTurn, map.asPlayersSeeIt(), pictureVersion(), visible.stream().map(Battle::token).toList(),
				areas.stream().filter(area -> !map.isUnexplored(area.heart())).toList());
	}

	private String pictureVersion() {
		return map.pictureId() == null ? null : Integer.toHexString(Objects.hash(map.pictureId(), map.unexploredRooms()));
	}

	private static TableView.Token token(Combatant combatant) {
		return new TableView.Token(combatant.id(), combatant.name(), combatant.x(), combatant.y(), combatant.player(), combatant.ally(),
				combatant.portraitId(), combatant.condition(), combatant.space(), combatant.marks());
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
		if (firstSide == null) {
			firstSide = combatant.side();
		}
		turnOf = combatant.id();
		hadTheirTurn.add(combatant.id());
		squadOf(combatant).map(Combatant::id).forEach(hadTheirTurn::add);
		noticeTurn();
	}

	/** Players go on seeing the last turn they could follow, so that nothing moves while someone hidden acts. */
	private void noticeTurn() {
		combatants.stream().filter(combatant -> combatant.id().equals(turnOf) && isVisible(combatant)).findFirst().ifPresent(_ -> {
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
	 * @param firstSide who began the fight, or null when nobody acted yet
	 * @param pool what the game master has left to spend
	 * @param lastSeenTurn whose turn players see, who may be hidden by now, or null when they saw nobody act yet
	 */
	public record State(UUID scene, GameKey game, TurnOrder turnOrder, BattleMap map, List<Combatant> combatants,
			Set<UUID> hadTheirTurn, UUID turnOf, int round, UUID lastSeenTurn, int lastSeenRound, Side firstSide, int pool,
			List<Area> areas) {
	}
}
