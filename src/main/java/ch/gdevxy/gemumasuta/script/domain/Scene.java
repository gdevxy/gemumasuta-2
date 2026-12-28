package ch.gdevxy.gemumasuta.script.domain;

import ch.gdevxy.gemumasuta.script.SessionId;
import ch.gdevxy.gemumasuta.shared.GmId;
import ch.gdevxy.gemumasuta.shared.StaleVersionException;
import java.util.List;
import java.util.UUID;

/** @param picture brought by the game master, or null to show the one of its mood */
public record Scene(UUID id, GmId owner, SessionId session, SceneText text, UUID picture, long version) {

	public static Scene begin(Session session, SceneText text) {
		return new Scene(UUID.randomUUID(), session.owner(), session.id(), text.unlessSaid(List.of()), null, 1);
	}

	/** The picture stays, because whoever only writes does not know about it. */
	public Scene rewrite(SceneText newText, long readVersion) {
		return rewrite(newText, picture, readVersion);
	}

	public Scene rewrite(SceneText newText, UUID newPicture, long readVersion) {
		if (readVersion != version) {
			throw new StaleVersionException("The scene");
		}
		return new Scene(id, owner, session, newText.unlessSaid(text.music()), newPicture, version + 1);
	}
}
