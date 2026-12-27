package ch.gdevxy.gemumasuta.play.domain;

import java.util.Optional;
import java.util.UUID;

/** The latest steps of a running fight. */
public interface BattleHistory {

	Optional<Step> latest(UUID battle);

	/** What the latest step was, without reading the whole battle before it. */
	Optional<String> latestDeed(UUID battle);

	/** Forgets the oldest ones when there are many. */
	void add(UUID battle, Step step);

	void remove(UUID battle, Step step);

	void clear(UUID battle);
}
