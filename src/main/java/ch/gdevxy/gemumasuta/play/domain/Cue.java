package ch.gdevxy.gemumasuta.play.domain;

import ch.gdevxy.gemumasuta.shared.NotFoundException;
import java.util.UUID;

/** @param kept true when it really happened */
public record Cue(UUID id, UUID sceneId, Improvisation words, boolean kept) {

	Cue keep() {
		return new Cue(id, sceneId, words, true);
	}

	Cue with(Find changed) {
		return new Cue(id, sceneId, words.withFinds(find -> find.id().equals(changed.id()) ? changed : find), kept);
	}

	Find find(UUID findId) {
		return words.finds().stream().filter(find -> find.id().equals(findId)).findFirst().orElseThrow(() -> new NotFoundException("Find"));
	}
}
