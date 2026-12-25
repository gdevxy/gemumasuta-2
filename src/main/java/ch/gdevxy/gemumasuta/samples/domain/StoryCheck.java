package ch.gdevxy.gemumasuta.samples.domain;

import ch.gdevxy.gemumasuta.samples.domain.Story.Fight;
import ch.gdevxy.gemumasuta.samples.domain.Story.Person;
import ch.gdevxy.gemumasuta.samples.domain.Story.Scene;
import ch.gdevxy.gemumasuta.samples.domain.Story.Secret;
import ch.gdevxy.gemumasuta.script.SessionView.BattleMap;
import ch.gdevxy.gemumasuta.script.SessionView.Piece;
import ch.gdevxy.gemumasuta.script.SessionView.PieceKind;
import ch.gdevxy.gemumasuta.script.SessionView.Spot;
import ch.gdevxy.gemumasuta.world.WorldView.Line;
import java.util.ArrayList;
import java.util.Collection;
import java.util.HashSet;
import java.util.List;
import java.util.Set;
import java.util.stream.Stream;

/** Finds what would leave a GM without words, or a battle without room, before anyone plays the story. */
public final class StoryCheck {

	private static final int CHANCES_PER_SECRET = 2;
	private static final int WIDEST_MAP = 40;
	private static final int HIGHEST_MAP = 30;
	private static final Set<PieceKind> SOLID = Set.of(PieceKind.WALL, PieceKind.VEHICLE, PieceKind.COVER);

	private final Story story;
	private final List<String> flaws = new ArrayList<>();

	private StoryCheck(Story story) {
		this.story = story;
	}

	public static List<String> flawsOf(Story story) {
		var check = new StoryCheck(story);
		check.story();
		return List.copyOf(check.flaws);
	}

	private void story() {
		var campaign = story.campaign();
		words("story", story.key(), story.line(), campaign.title(), campaign.premise(), campaign.tone(), story.title(),
				story.session().opening());
		some("story", "players", campaign.players());
		some("story", "timeline", story.session().timeline());
		some("story", "scenes", story.session().scenes());
		unique("person", campaign.people().stream().map(Person::id));
		unique("secret", campaign.secrets().stream().map(Secret::id));
		campaign.people().forEach(this::person);
		campaign.secrets().forEach(this::secret);
		story.session().timeline().forEach(hour -> words("timeline", hour.at(), hour.what()));
		story.session().scenes().forEach(this::scene);
	}

	private void person(Person person) {
		words(person.id(), person.name(), person.role(), person.wants(), person.fears(), person.look(), person.voice(),
				person.hello(), person.never());
		lines(person, "ask", person.ask());
		lines(person, "push", person.push());
	}

	private void lines(Person person, String part, List<Line> lines) {
		some(person.id(), part, lines);
		lines.forEach(line -> words(person.id() + " " + part, line.topic(), line.say()));
	}

	private void secret(Secret secret) {
		words(secret.id(), secret.text());
		var chances = story.session().scenes().stream().filter(scene -> scene.secrets().contains(secret.id())).count();
		if (chances < CHANCES_PER_SECRET) {
			flaws.add("secret " + secret.id() + " can come out in only " + chances + " scene(s)");
		}
	}

	private void scene(Scene scene) {
		words("scene", scene.name(), scene.place());
		if (scene.mood() == null) {
			flaws.add(scene.name() + " has no mood");
		}
		some(scene.name(), "read aloud", scene.readAloud());
		some(scene.name(), "details", scene.lookCloser());
		some(scene.name(), "people", scene.people());
		some(scene.name(), "secrets", scene.secrets());
		some(scene.name(), "moments", scene.moments());
		scene.readAloud().forEach(paragraph -> words(scene.name(), paragraph));
		scene.lookCloser().forEach(detail -> words(scene.name(), detail.what(), detail.text()));
		scene.moments().forEach(moment -> words(scene.name(), moment));
		known(scene, "person", scene.people(), story.campaign().people().stream().map(Person::id).toList());
		known(scene, "secret", scene.secrets(), story.campaign().secrets().stream().map(Secret::id).toList());
		if (scene.fight() != null) {
			fight(scene, scene.fight());
		}
	}

	private void fight(Scene scene, Fight fight) {
		words(scene.name() + " fight", fight.name(), fight.begin(), fight.plan(), fight.twist());
		some(fight.name(), "endings", fight.endings());
		some(fight.name(), "foes", fight.foes());
		fight.endings().forEach(ending -> words(fight.name(), ending.when(), ending.text()));
		fight.foes().forEach(foe -> {
			words(fight.name(), foe.name());
			if (!scene.people().contains(foe.person())) {
				flaws.add(foe.person() + " fights in " + scene.name() + " without being there");
			}
		});
		if (fight.playerSpots().size() < story.campaign().players().size()) {
			flaws.add(fight.name() + " has fewer spots than players");
		}
		map(fight);
	}

	private void map(Fight fight) {
		var map = fight.map();
		if (map.ground() == null || map.width() < 1 || map.width() > WIDEST_MAP || map.height() < 1 || map.height() > HIGHEST_MAP) {
			flaws.add(fight.name() + " has an impossible map");
		}
		map.pieces().stream().filter(piece -> !fits(piece, map))
				.forEach(piece -> flaws.add(fight.name() + " has a piece off the map: " + piece));
		var taken = new HashSet<Spot>();
		Stream.concat(fight.foes().stream().map(foe -> new Spot(foe.x(), foe.y())), fight.playerSpots().stream())
				.forEach(spot -> {
					if (!isFree(spot, map)) {
						flaws.add(fight.name() + " puts someone off the map or inside something solid: " + spot);
					}
					if (!taken.add(spot)) {
						flaws.add(fight.name() + " puts two people on one square: " + spot);
					}
				});
	}

	private static boolean fits(Piece piece, BattleMap map) {
		return piece.kind() != null && piece.w() > 0 && piece.h() > 0 && piece.x() >= 0 && piece.y() >= 0
				&& piece.x() + piece.w() <= map.width() && piece.y() + piece.h() <= map.height();
	}

	private static boolean isFree(Spot spot, BattleMap map) {
		return spot.x() >= 0 && spot.y() >= 0 && spot.x() < map.width() && spot.y() < map.height()
				&& map.pieces().stream().filter(piece -> SOLID.contains(piece.kind())).noneMatch(piece -> covers(piece, spot));
	}

	private static boolean covers(Piece piece, Spot spot) {
		return spot.x() >= piece.x() && spot.x() < piece.x() + piece.w()
				&& spot.y() >= piece.y() && spot.y() < piece.y() + piece.h();
	}

	private void known(Scene scene, String what, List<String> used, List<String> existing) {
		used.stream().filter(id -> !existing.contains(id))
				.forEach(id -> flaws.add(scene.name() + " mentions unknown " + what + " " + id));
		unique(what + " in " + scene.name(), used.stream());
	}

	private void unique(String what, Stream<String> ids) {
		var seen = new HashSet<String>();
		ids.filter(id -> !seen.add(id)).forEach(id -> flaws.add(what + " " + id + " appears twice"));
	}

	private void some(String where, String part, Collection<?> things) {
		if (things.isEmpty()) {
			flaws.add(where + " has no " + part);
		}
	}

	private void words(String where, String... texts) {
		if (Stream.of(texts).anyMatch(text -> text == null || text.isBlank())) {
			flaws.add(where + " has an empty text");
		}
	}
}
