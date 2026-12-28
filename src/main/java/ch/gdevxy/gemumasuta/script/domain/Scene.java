package ch.gdevxy.gemumasuta.script.domain;

import ch.gdevxy.gemumasuta.script.SessionId;
import ch.gdevxy.gemumasuta.shared.GmId;
import ch.gdevxy.gemumasuta.shared.StaleVersionException;
import java.util.List;
import java.util.UUID;

public record Scene(UUID id, GmId owner, SessionId session, SceneText text, long version) {

	public static Scene begin(Session session, SceneText text) {
		return new Scene(UUID.randomUUID(), session.owner(), session.id(), text.unlessSaid(List.of()), 1);
	}

	public Scene rewrite(SceneText newText, long readVersion) {
		if (readVersion != version) {
			throw new StaleVersionException("The scene");
		}
		return new Scene(id, owner, session, newText.unlessSaid(text.music()), version + 1);
	}
}
