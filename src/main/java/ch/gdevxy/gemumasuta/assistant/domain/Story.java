package ch.gdevxy.gemumasuta.assistant.domain;

import ch.gdevxy.gemumasuta.play.EveningView;
import ch.gdevxy.gemumasuta.ruleset.GameSystem;
import ch.gdevxy.gemumasuta.script.SessionView;
import ch.gdevxy.gemumasuta.script.SessionView.SceneView;
import ch.gdevxy.gemumasuta.shared.NotFoundException;
import ch.gdevxy.gemumasuta.world.WorldView;
import ch.gdevxy.gemumasuta.world.WorldView.PersonView;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

/** Everything known when something is written: the world, the session if there is one, and the evening if it was played. */
public record Story(GameSystem game, WorldView world, Optional<SessionView> session, Optional<EveningView> evening) {

	public static Story of(GameSystem game, WorldView world) {
		return new Story(game, world, Optional.empty(), Optional.empty());
	}

	public List<SceneView> scenes() {
		return session.map(SessionView::scenes).orElse(List.of());
	}

	public SceneView scene(UUID id) {
		return scenes().stream().filter(scene -> scene.id().equals(id)).findFirst()
				.orElseThrow(() -> new NotFoundException("Scene"));
	}

	public PersonView person(UUID id) {
		return world.people().stream().filter(person -> person.id().equals(id)).findFirst()
				.orElseThrow(() -> new NotFoundException("Person"));
	}

	public boolean learned(UUID secret) {
		return evening.map(EveningView::learned).orElse(List.of()).contains(secret);
	}

	public boolean visited(UUID scene) {
		return evening.map(EveningView::visited).orElse(List.of()).contains(scene);
	}
}
