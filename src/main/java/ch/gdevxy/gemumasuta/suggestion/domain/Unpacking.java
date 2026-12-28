package ch.gdevxy.gemumasuta.suggestion.domain;

import ch.gdevxy.gemumasuta.script.Foe;
import ch.gdevxy.gemumasuta.script.Scripts.NewScene;
import ch.gdevxy.gemumasuta.script.SessionView.FightView;
import ch.gdevxy.gemumasuta.shared.Inputs;
import ch.gdevxy.gemumasuta.shared.InvalidInputException;
import ch.gdevxy.gemumasuta.world.WorldView.SecretView;
import ch.gdevxy.gemumasuta.world.Worlds.NewPerson;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;
import java.util.stream.IntStream;
import java.util.stream.Stream;

/** Gives everything in a parcel an id, and turns the names its scenes refer to into ids. */
final class Unpacking {

	private static final int LONGEST_NAME = 200;
	private static final int LONGEST_SCENE_NAME = 300;

	private final Contents before;
	private final Known known;
	private final Map<String, UUID> names;
	private final List<NewPerson> people;
	private final List<SecretView> secrets;

	Unpacking(Contents before, Map<String, UUID> names, Known known) {
		this.before = before;
		this.known = known;
		this.names = new LinkedHashMap<>(names);
		this.people = new ArrayList<>(before.people());
		this.secrets = new ArrayList<>(before.secrets());
	}

	Contents unpack(Parcel parcel) {
		Inputs.list("People", parcel.people(), Contents.MOST).forEach(person -> people.add(withId(name(person), present(person.what(), "person"))));
		Inputs.list("Secrets", parcel.secrets(), Contents.MOST).forEach(secret -> secrets.add(new SecretView(name(secret), secret.what())));
		var scenes = new ArrayList<>(before.scenes());
		Inputs.list("Scenes", parcel.scenes(), Contents.MOST).forEach(scene -> scenes.add(resolved(scene, present(scene.scene(), "scene"))));
		return new Contents(either(before.story(), parcel.story(), "story"), people, secrets,
				either(before.session(), parcel.session(), "session"), scenes);
	}

	Map<String, UUID> names() {
		return names;
	}

	private UUID name(Named<?> named) {
		var name = Inputs.requiredText("The name to refer to a person or secret by", named.name(), LONGEST_NAME);
		var id = UUID.randomUUID();
		if (names.putIfAbsent(name, id) != null) {
			throw new InvalidInputException("\"%s\" is taken. Every person and secret in a suggestion needs a name of its own to refer to".formatted(name));
		}
		return id;
	}

	private NewScene resolved(SceneParcel parcel, NewScene scene) {
		var name = Inputs.requiredText("The name of the scene", scene.name(), LONGEST_SCENE_NAME);
		return new NewScene(name, scene.place(), scene.mood(), scene.atmosphere(), scene.readAloud(), scene.lookCloser(), scene.notes(),
				Inputs.list("People in the scene", parcel.people(), Contents.MOST).stream().map(this::person).toList(),
				Inputs.list("Secrets of the scene", parcel.secrets(), Contents.MOST).stream().map(this::secret).toList(),
				scene.moments(), resolved(scene.fight(), Inputs.list("Opponents", parcel.foes(), Contents.MOST)));
	}

	private FightView resolved(FightView fight, List<String> who) {
		if (fight == null) {
			if (!who.isEmpty()) {
				throw new InvalidInputException("There are opponents, but no fight. Describe the fight too, or leave them out");
			}
			return null;
		}
		if (fight.map() != null && fight.map().pictureId() != null) {
			throw new InvalidInputException("A map cannot bring a picture. Leave it out");
		}
		var foes = Inputs.list("Opponents", fight.foes(), Contents.MOST);
		if (foes.size() != who.size()) {
			throw new InvalidInputException("The fight describes %d opponents, but names %d people who fight. The numbers must be equal, one person for each opponent"
					.formatted(foes.size(), who.size()));
		}
		return new FightView(fight.name(), fight.begin(), fight.plan(), fight.twist(), fight.endings(), fight.map(),
				IntStream.range(0, foes.size()).mapToObj(i -> is(foes.get(i), person(who.get(i)))).toList(), fight.playerSpots());
	}

	private UUID person(String reference) {
		return resolve(reference, "nobody", "somebody", known.people(), people.stream().map(NewPerson::id).collect(Collectors.toSet()));
	}

	private UUID secret(String reference) {
		return resolve(reference, "no secret", "a secret", known.secrets(), secrets.stream().map(SecretView::id).collect(Collectors.toSet()));
	}

	private UUID resolve(String reference, String none, String some, Set<UUID> existing, Set<UUID> brought) {
		var wanted = reference.strip();
		var named = names.get(wanted);
		if (named != null && brought.contains(named)) {
			return named;
		}
		return Stream.concat(existing.stream(), brought.stream()).filter(id -> id.toString().equalsIgnoreCase(wanted)).findFirst()
				.orElseThrow(() -> new InvalidInputException("There is %s called \"%s\". Names in this suggestion: %s. Use one of them, the id of %s in the story, or bring them along"
						.formatted(none, shortened(wanted), choices(brought), some)));
	}

	private String choices(Set<UUID> brought) {
		var choices = names.entrySet().stream().filter(name -> brought.contains(name.getValue()))
				.map(name -> "\"" + name.getKey() + "\"").collect(Collectors.joining(", "));
		return choices.isEmpty() ? "none yet" : choices;
	}

	private static String shortened(String text) {
		return text.length() > LONGEST_NAME ? text.substring(0, LONGEST_NAME) : text;
	}

	private static <T> T present(T what, String kind) {
		if (what == null) {
			throw new InvalidInputException("One %s is empty".formatted(kind));
		}
		return what;
	}

	private static <T> T either(T before, T added, String what) {
		if (before != null && added != null) {
			throw new InvalidInputException("The %s was already suggested and stays as it is. Leave it out, and add only what is new".formatted(what));
		}
		return before == null ? added : before;
	}

	private static NewPerson withId(UUID id, NewPerson person) {
		return new NewPerson(id, person.name(), person.role(), person.group(), person.wants(), person.fears(), person.look(),
				person.voice(), person.hello(), person.ask(), person.push(), person.never(), person.sheet(), person.skills(),
				person.attacks(), person.gear());
	}

	private static Foe is(Foe foe, UUID person) {
		return new Foe(person, foe.name(), foe.x(), foe.y());
	}
}
