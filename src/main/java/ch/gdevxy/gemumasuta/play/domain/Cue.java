package ch.gdevxy.gemumasuta.play.domain;

import java.util.UUID;

/** @param kept true when it really happened */
public record Cue(UUID id, UUID sceneId, Improvisation words, boolean kept) {

	Cue keep() {
		return new Cue(id, sceneId, words, true);
	}
}
