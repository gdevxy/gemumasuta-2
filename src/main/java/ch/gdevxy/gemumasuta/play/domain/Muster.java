package ch.gdevxy.gemumasuta.play.domain;

import ch.gdevxy.gemumasuta.ruleset.CombatProfile;
import ch.gdevxy.gemumasuta.ruleset.CombatProfile.DamageTrack;
import ch.gdevxy.gemumasuta.ruleset.GameSystem;
import ch.gdevxy.gemumasuta.ruleset.GameSystem.TurnOrder;
import ch.gdevxy.gemumasuta.script.Foe;
import ch.gdevxy.gemumasuta.script.SessionView.FightView;
import ch.gdevxy.gemumasuta.script.SessionView.SceneView;
import ch.gdevxy.gemumasuta.script.Spot;
import ch.gdevxy.gemumasuta.shared.Inputs;
import ch.gdevxy.gemumasuta.shared.InvalidInputException;
import ch.gdevxy.gemumasuta.world.WorldView.PersonView;
import ch.gdevxy.gemumasuta.world.WorldView.PlayerView;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.UUID;
import java.util.function.Function;
import java.util.stream.Collectors;
import java.util.stream.IntStream;
import java.util.stream.Stream;

/** Brings the opponents of a scene and the players of the campaign together on the battleground. */
public record Muster(GameSystem game, Function<PersonView, CombatProfile> rules, Dice dice) {

	private static final int LONGEST_NAME = 300;

	public Battle begin(Evening evening, SceneView scene, Story story) {
		var fight = scene.fight();
		if (fight == null) {
			throw new InvalidInputException("Nobody fights in this scene.");
		}
		var floor = new Floor(fight.map());
		var foes = foes(fight, story, floor);
		var players = players(fight, story.world().campaign().party(), floor);
		return Battle.begin(evening, scene.id(), game, fight.map(), Stream.concat(players.stream(), foes.stream()).toList());
	}

	/** Somebody who comes later waits out of the players' sight, until the game master shows them. Allies come in beside the players. */
	public Combatant latecomer(PersonView person, String name, Side side, Battle battle) {
		var profile = rules.apply(person);
		var floor = new Floor(battle.map(), battle.combatants().stream().flatMap(Combatant::squares));
		var isAlly = side == Side.PLAYERS;
		var entrance = isAlly ? besidePlayers(battle) : middleOf(battle);
		return combatant(person, Inputs.text("The name", name, LONGEST_NAME), floor.take(entrance, profile.space()), profile, scoreOfKind(person, profile, battle))
				.on(side).withHidden(!isAlly);
	}

	private static Spot besidePlayers(Battle battle) {
		return battle.combatants().stream().filter(one -> one.player() && !one.out()).findFirst()
				.map(player -> new Spot(player.x(), player.y())).orElseGet(() -> middleOf(battle));
	}

	private static Spot middleOf(Battle battle) {
		return new Spot(battle.map().width() / 2, battle.map().height() / 2);
	}

	private Integer scoreOfKind(PersonView person, CombatProfile profile, Battle battle) {
		return battle.combatants().stream().filter(one -> rollsTogether(profile) && person.id().equals(one.personId()))
				.map(Combatant::initiative).filter(Objects::nonNull).findFirst().orElseGet(() -> initiative(profile));
	}

	private List<Combatant> foes(FightView fight, Story story, Floor floor) {
		var foes = new ArrayList<Combatant>();
		var shared = new HashMap<UUID, Integer>();
		for (var foe : fight.foes()) {
			story.findPerson(foe.personId()).ifPresent(person -> {
				var profile = rules.apply(person);
				var score = rollsTogether(profile) ? shared.computeIfAbsent(person.id(), _ -> initiative(profile)) : initiative(profile);
				foes.add(combatant(person, foe.name(), floor.take(foe.spot(), profile.space()), profile, score));
			});
		}
		return foes;
	}

	private static Combatant combatant(PersonView person, String name, Spot spot, CombatProfile profile, Integer score) {
		return new Combatant(UUID.randomUUID(), name == null || name.isBlank() ? person.name() : name, person.id(), null, person.portraitId(),
				spot.x(), spot.y(), false, score, profile, person.attacks(), unhurt(profile.tracks().stream()),
				unhurt(profile.tracks().stream().filter(track -> track.grades() != null)), null, List.of(), Side.FOES);
	}

	private static Map<String, Integer> unhurt(Stream<DamageTrack> tracks) {
		return tracks.collect(Collectors.toMap(DamageTrack::key, _ -> 0));
	}

	private boolean rollsTogether(CombatProfile profile) {
		return hasScores(profile) && profile.initiative().together();
	}

	private boolean hasScores(CombatProfile profile) {
		return game.turnOrder() == TurnOrder.INITIATIVE && profile.initiative() != null;
	}

	private Integer initiative(CombatProfile profile) {
		if (!hasScores(profile)) {
			return null;
		}
		var rolled = profile.initiative();
		return rolled.base() + IntStream.range(0, rolled.dice()).map(_ -> dice.roll(rolled.sides())).sum();
	}

	/** Whoever has a face but no name yet is called by their place. */
	private static List<Combatant> players(FightView fight, List<PlayerView> party, Floor floor) {
		var here = party.stream().filter(player -> !player.blank()).toList();
		var spots = fight.playerSpots().isEmpty() ? List.of(new Spot(0, 0)) : fight.playerSpots();
		return IntStream.range(0, here.size())
				.mapToObj(i -> Combatant.player(here.get(i), here.get(i).name().isEmpty() ? "Player " + (i + 1) : here.get(i).name(), floor.take(spots.get(i % spots.size()), 1)))
				.toList();
	}
}
