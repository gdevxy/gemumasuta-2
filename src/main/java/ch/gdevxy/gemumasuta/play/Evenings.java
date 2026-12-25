package ch.gdevxy.gemumasuta.play;

import ch.gdevxy.gemumasuta.script.SessionId;
import ch.gdevxy.gemumasuta.shared.GmId;
import ch.gdevxy.gemumasuta.world.CampaignId;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;

public interface Evenings {

	/** Empty when the session has not been played yet. */
	Optional<EveningView> of(GmId gm, SessionId session);

	/** Secrets of the campaign that players learned in any session so far. Unknown or foreign campaigns are NotFoundException. */
	Set<UUID> learned(GmId gm, CampaignId campaign);
}
