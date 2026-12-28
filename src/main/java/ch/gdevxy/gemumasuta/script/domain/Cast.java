package ch.gdevxy.gemumasuta.script.domain;

import ch.gdevxy.gemumasuta.script.Foe;
import java.util.Set;
import java.util.UUID;

/** The people and secrets a campaign has right now, which are all a scene may refer to. */
public record Cast(Set<UUID> people, Set<UUID> secrets) {

	public Cast {
		people = Set.copyOf(people);
		secrets = Set.copyOf(secrets);
	}

	/**
	 * Leaves out people and secrets the campaign does not have. They were deleted while the scene was open or after it was
	 * written. An id of another campaign looks the same, and must, so that nobody learns that it exists.
	 */
	public SceneText onlyKnown(SceneText scene) {
		return new SceneText(scene.name(), scene.place(), scene.mood(), scene.atmosphere(), scene.readAloud(), scene.lookCloser(), scene.notes(),
				scene.people().stream().filter(people::contains).toList(),
				scene.secrets().stream().filter(secrets::contains).toList(),
				scene.moments(), onlyKnown(scene.fight()), scene.music());
	}

	private Fight onlyKnown(Fight fight) {
		return fight == null ? null : fight.withFoes(fight.foes().stream().filter(this::knows).toList());
	}

	private boolean knows(Foe foe) {
		return people.contains(foe.personId());
	}
}
