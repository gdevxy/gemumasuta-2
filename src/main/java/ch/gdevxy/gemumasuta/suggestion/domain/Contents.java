package ch.gdevxy.gemumasuta.suggestion.domain;

import ch.gdevxy.gemumasuta.script.Foe;
import ch.gdevxy.gemumasuta.script.Hour;
import ch.gdevxy.gemumasuta.script.Scripts.NewScene;
import ch.gdevxy.gemumasuta.shared.Inputs;
import ch.gdevxy.gemumasuta.shared.InvalidInputException;
import ch.gdevxy.gemumasuta.world.WorldView.SecretView;
import ch.gdevxy.gemumasuta.world.Worlds.NewPerson;
import java.util.List;
import java.util.Objects;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;
import java.util.stream.Stream;

/** Every kind of suggestion has the same shape, and uses the parts it needs. */
public record Contents(StoryHead story, List<NewPerson> people, List<SecretView> secrets, SessionHead session, List<NewScene> scenes,
		List<Change> changes) {

	static final Contents EMPTY = new Contents(null, null, null, null, null);
	static final int MOST = 100;

	public Contents {
		people = Objects.requireNonNullElse(people, List.of());
		secrets = Objects.requireNonNullElse(secrets, List.of());
		scenes = Objects.requireNonNullElse(scenes, List.of());
		changes = Objects.requireNonNullElse(changes, List.of());
	}

	/** Of a suggestion that brings something new. */
	public Contents(StoryHead story, List<NewPerson> people, List<SecretView> secrets, SessionHead session, List<NewScene> scenes) {
		this(story, people, secrets, session, scenes, List.of());
	}

	static Contents of(List<Change> changes) {
		return new Contents(null, null, null, null, null, changes);
	}

	public record StoryHead(String title, String premise, String tone) {
	}

	public record SessionHead(String title, String recap, String opening, List<Hour> timeline) {
	}

	/** Refuses what does not belong together, and what the world and the script would drop without a word. */
	public void check(Kind kind) {
		Inputs.list("People", people, MOST);
		Inputs.list("Secrets", secrets, MOST);
		Inputs.list("Scenes", scenes, MOST);
		switch (kind) {
			case STORY -> {
				needed(story, "A new story needs a title");
				if (!scenes.isEmpty()) {
					needed(session, "The scenes of a new story need its first session. Add the session, with a title, first or together with them");
				}
			}
			case SESSION -> {
				unwanted(story, "A session belongs to an existing story. Leave out the part about the story");
				needed(session, "A new session needs a title");
			}
			case SCENE -> {
				onlyForAnExistingSession("A scene");
				if (scenes.size() != 1) {
					throw new InvalidInputException("This must be exactly one scene, not %d. Several belong in a new session".formatted(scenes.size()));
				}
			}
			case PERSON -> {
				onlyForAnExistingSession("A person");
				if (!scenes.isEmpty()) {
					throw new InvalidInputException("A person comes without scenes. Suggest a scene that brings the person along instead");
				}
				if (people.size() != 1) {
					throw new InvalidInputException("This must be exactly one person, not %d".formatted(people.size()));
				}
			}
			case CHANGES -> throw new InvalidInputException("These are changes to a story. Choose which of them to keep");
		}
		people.forEach(Contents::checkSheet);
	}

	/** Whether everybody and everything the scenes and changes refer to is brought along or exists. */
	boolean isCompleteWith(Known known) {
		var everybody = union(known.people(), people.stream().map(NewPerson::id));
		var everything = union(known.secrets(), secrets.stream().map(SecretView::id));
		return scenes.stream().allMatch(scene -> everybody.containsAll(scene.people()) && everything.containsAll(scene.secrets())
				&& (scene.fight() == null || scene.fight().foes().stream().map(Foe::personId).allMatch(everybody::contains)))
				&& everybody.containsAll(referredTo(Field.SCENE_PEOPLE)) && everything.containsAll(referredTo(Field.SCENE_SECRETS));
	}

	private List<UUID> referredTo(Field field) {
		return changes.stream().filter(change -> change.field() == field).flatMap(change -> change.after().texts().stream()).map(UUID::fromString).toList();
	}

	private void onlyForAnExistingSession(String what) {
		unwanted(story, what + " belongs to an existing story. Leave out the part about the story");
		unwanted(session, what + " comes without a session. Leave out the part about the session");
	}

	private static void checkSheet(NewPerson person) {
		if (person.sheet() != null) {
			person.sheet().forEach((field, value) -> {
				if (value == null || value.replace("\0", "").isBlank()) {
					throw new InvalidInputException("The sheet of \"%s\" has nothing in \"%s\". Fill it in, or leave the field out"
							.formatted(person.name(), field));
				}
			});
		}
	}

	private static void needed(Object part, String otherwise) {
		if (part == null) {
			throw new InvalidInputException(otherwise);
		}
	}

	private static void unwanted(Object part, String otherwise) {
		if (part != null) {
			throw new InvalidInputException(otherwise);
		}
	}

	private static Set<UUID> union(Set<UUID> known, Stream<UUID> brought) {
		return Stream.concat(known.stream(), brought).collect(Collectors.toSet());
	}
}
