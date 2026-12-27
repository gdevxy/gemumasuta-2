package ch.gdevxy.gemumasuta.suggestion.domain;

import ch.gdevxy.gemumasuta.suggestion.domain.Contents.SessionHead;
import ch.gdevxy.gemumasuta.suggestion.domain.Contents.StoryHead;
import ch.gdevxy.gemumasuta.world.Worlds.NewPerson;
import java.util.List;

/** What an assistant hands in. Every part may be null. The ids inside are ignored. */
public record Parcel(StoryHead story, List<Named<NewPerson>> people, List<Named<String>> secrets, SessionHead session,
		List<SceneParcel> scenes) implements Delivery {

	static final Parcel EMPTY = new Parcel(null, null, null, null, null);
}
