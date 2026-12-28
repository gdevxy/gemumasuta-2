package ch.gdevxy.gemumasuta.play.domain;

import ch.gdevxy.gemumasuta.shared.GmId;
import ch.gdevxy.gemumasuta.world.CampaignId;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface BattleRepository {

	Optional<Battle> find(GmId owner, UUID id);

	/** Nobody else can change the battle until the transaction ends. */
	Optional<Battle> lock(GmId owner, UUID id);

	/** Nobody else can change them until the transaction ends. */
	List<Battle> lockRunning(CampaignId campaign);

	Optional<Battle> findRunning(String tableCode);

	void add(Battle battle);

	/** Stores the battle under {@code battle.version() + 1}. */
	void update(Battle battle);
}
