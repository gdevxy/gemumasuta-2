package ch.gdevxy.gemumasuta.assistant.domain;

import ch.gdevxy.gemumasuta.script.SessionView.SceneView;
import ch.gdevxy.gemumasuta.world.WorldView.SecretView;
import java.util.List;

/** The secrets the players could easily miss tonight. */
public final class SecretChances {

	/** @param scenes where it can come out: none, or a single one */
	public record AtRisk(SecretView secret, List<SceneView> scenes) {
	}

	private SecretChances() {
	}

	public static List<AtRisk> atRisk(Story story) {
		return story.world().secrets().stream()
				.filter(secret -> !story.learned(secret.id()))
				.map(secret -> new AtRisk(secret, story.scenes().stream().filter(scene -> scene.secrets().contains(secret.id())).toList()))
				.filter(risk -> risk.scenes().size() < 2)
				.toList();
	}
}
