package ch.gdevxy.gemumasuta.play.domain;

import ch.gdevxy.gemumasuta.ruleset.CombatProfile;
import ch.gdevxy.gemumasuta.ruleset.CombatProfile.DamageTrack;
import ch.gdevxy.gemumasuta.ruleset.GameSystem;
import ch.gdevxy.gemumasuta.ruleset.GameSystem.TurnOrder;
import ch.gdevxy.gemumasuta.script.SessionView.FightView;
import ch.gdevxy.gemumasuta.script.SessionView.Foe;
import ch.gdevxy.gemumasuta.script.SessionView.SceneView;
import ch.gdevxy.gemumasuta.script.SessionView.Spot;
import ch.gdevxy.gemumasuta.shared.InvalidInputException;
import ch.gdevxy.gemumasuta.world.WorldView.PersonView;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.function.Function;
import java.util.stream.Collectors;
import java.util.stream.IntStream;
import java.util.stream.Stream;

/** Brings the opponents of a scene and the players of the campaign together on the battleground. */
public record Muster(GameSystem game, Function<PersonView, CombatProfile> rules, Dice dice) {

	public Battle begin(Evening evening, SceneView scene, Story story) {
		var fight = scene.fight();
		if (fight == null) {
			throw new InvalidInputException("Nobody fights in this scene.");
		}
		var floor = new Floor(fight.map());
		var foes = foes(fight, story, floor);
		var players = players(fight, story.world().campaign().players(), floor);
		return Battle.begin(evening, scene.id(), game, fight.map(), Stream.concat(players.stream(), foes.stream()).toList());
	}

	private List<Combatant> foes(FightView fight, Story story, Floor floor) {
		var foes = new ArrayList<Combatant>();
		for (var foe : fight.foes()) {
			story.findPerson(foe.personId()).ifPresent(person -> foes.add(foe(foe, person, floor.take(new Square(foe.x(), foe.y())))));
		}
		return foes;
	}

	private Combatant foe(Foe foe, PersonView person, Square square) {
		var profile = rules.apply(person);
		var name = foe.name().isBlank() ? person.name() : foe.name();
		return new Combatant(UUID.randomUUID(), name, person.id(), person.portraitId(), square.x(), square.y(), false, initiative(profile),
				profile, person.attacks(), unhurt(profile), null);
	}

	private static Map<String, Integer> unhurt(CombatProfile profile) {
		return profile.tracks().stream().collect(Collectors.toMap(DamageTrack::key, _ -> 0));
	}

	private Integer initiative(CombatProfile profile) {
		if (game.turnOrder() == TurnOrder.CALLED || profile.initiative() == null) {
			return null;
		}
		return profile.initiative().base() + IntStream.range(0, profile.initiative().dice()).map(die -> dice.roll()).sum();
	}

	private static List<Combatant> players(FightView fight, List<String> names, Floor floor) {
		var spots = fight.playerSpots().isEmpty() ? List.of(new Spot(0, 0)) : fight.playerSpots();
		return IntStream.range(0, names.size())
				.mapToObj(i -> {
					var spot = spots.get(i % spots.size());
					return Combatant.player(names.get(i), floor.take(new Square(spot.x(), spot.y())));
				})
				.toList();
	}
}
