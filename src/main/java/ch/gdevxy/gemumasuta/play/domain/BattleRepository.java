package ch.gdevxy.gemumasuta.play.domain;

import ch.gdevxy.gemumasuta.shared.GmId;
import java.util.Optional;
import java.util.UUID;

public interface BattleRepository {

	Optional<Battle> find(GmId owner, UUID id);

	/** Nobody else can change the battle until the transaction ends. */
	Optional<Battle> lock(GmId owner, UUID id);

	Optional<Battle> findRunning(String tableCode);

	void add(Battle battle);

	/** Stores the battle under {@code battle.version() + 1}. */
	void update(Battle battle);
}
