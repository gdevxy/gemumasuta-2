package ch.gdevxy.gemumasuta.script.domain;

import ch.gdevxy.gemumasuta.script.SessionView.Foe;
import ch.gdevxy.gemumasuta.shared.InvalidInputException;
import java.util.Set;
import java.util.UUID;

/** The people and secrets a campaign has right now, which are all a scene may refer to. */
public record Cast(Set<UUID> people, Set<UUID> secrets) {

	public Cast {
		people = Set.copyOf(people);
		secrets = Set.copyOf(secrets);
	}

	public SceneText check(SceneText scene) {
		if (!people.containsAll(scene.people())) {
			throw new InvalidInputException("Someone in this scene does not belong to the campaign.");
		}
		if (!secrets.containsAll(scene.secrets())) {
			throw new InvalidInputException("A secret of this scene does not belong to the campaign.");
		}
		if (scene.fight() != null && !scene.fight().foes().stream().allMatch(this::knows)) {
			throw new InvalidInputException("An opponent in this fight does not belong to the campaign.");
		}
		return scene;
	}

	/** Leaves out people and secrets that were deleted after the scene was written. */
	public SceneText onlyKnown(SceneText scene) {
		return new SceneText(scene.name(), scene.place(), scene.mood(), scene.readAloud(), scene.lookCloser(),
				scene.people().stream().filter(people::contains).toList(),
				scene.secrets().stream().filter(secrets::contains).toList(),
				scene.moments(), onlyKnown(scene.fight()));
	}

	private Fight onlyKnown(Fight fight) {
		return fight == null ? null : fight.withFoes(fight.foes().stream().filter(this::knows).toList());
	}

	private boolean knows(Foe foe) {
		return people.contains(foe.personId());
	}
}
