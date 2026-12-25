package ch.gdevxy.gemumasuta.script.domain;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface Scenes {

	/** In the order of the session. */
	List<Scene> of(Session session);

	/** Nobody else can change the scene until the transaction ends. */
	Optional<Scene> lock(Session session, UUID id);

	void add(Scene scene);

	void update(Scene scene);

	void remove(Scene scene);
}
