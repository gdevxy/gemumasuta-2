package ch.gdevxy.gemumasuta.play.domain;

import ch.gdevxy.gemumasuta.script.SessionId;
import ch.gdevxy.gemumasuta.shared.GmId;
import ch.gdevxy.gemumasuta.world.CampaignId;
import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;

/** "Lock" means that nobody else can change the evening until the transaction ends. */
public interface EveningRepository {

	Optional<Evening> find(GmId owner, SessionId session);

	Optional<Evening> find(GmId owner, UUID id);

	/** What players learned in any session of the campaign. */
	Set<UUID> learned(GmId owner, CampaignId campaign);

	Optional<Evening> lock(GmId owner, UUID id);

	List<Evening> lockAll(SessionId session);

	List<Evening> lockAll(CampaignId campaign);

	List<Evening> lockAll(GmId owner);

	/** Does nothing when the session already has an evening. */
	void addIfFirst(Evening evening);

	void update(Evening evening);

	void notePlayed(Evening evening, Instant at);

	/** One evening for each campaign, the latest first and those from before anybody took note last. */
	List<LastPlayed> lastPlayed(GmId owner);

	/** Removes its battles too. */
	void remove(Evening evening);
}
