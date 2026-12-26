package ch.gdevxy.gemumasuta.play.domain;

import ch.gdevxy.gemumasuta.script.SessionView;
import ch.gdevxy.gemumasuta.script.SessionView.SceneView;
import ch.gdevxy.gemumasuta.shared.NotFoundException;
import ch.gdevxy.gemumasuta.world.WorldView;
import ch.gdevxy.gemumasuta.world.WorldView.PersonView;
import ch.gdevxy.gemumasuta.world.WorldView.SecretView;
import java.util.Optional;
import java.util.UUID;

/** What was written, as it is now. It may have changed since the evening began. */
public record Story(WorldView world, SessionView session) {

	public SceneView scene(UUID id) {
		return findScene(id).orElseThrow(() -> new NotFoundException("Scene"));
	}

	public Optional<SceneView> findScene(UUID id) {
		return session.scenes().stream().filter(scene -> scene.id().equals(id)).findFirst();
	}

	public boolean hasSecret(UUID id) {
		return world.secrets().stream().anyMatch(secret -> secret.id().equals(id));
	}

	/** Position of the last entry in the timeline. */
	public int lastHour() {
		return Math.max(0, session.timeline().size() - 1);
	}

	SecretView secret(UUID id) {
		return world.secrets().stream().filter(secret -> secret.id().equals(id)).findFirst()
				.orElseThrow(() -> new NotFoundException("Secret"));
	}

	public Optional<PersonView> findPerson(UUID id) {
		return world.people().stream().filter(person -> person.id().equals(id)).findFirst();
	}
}
