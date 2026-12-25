package ch.gdevxy.gemumasuta.script.domain;

import ch.gdevxy.gemumasuta.script.SessionId;
import ch.gdevxy.gemumasuta.shared.GmId;
import ch.gdevxy.gemumasuta.world.CampaignId;
import java.util.List;
import java.util.Optional;

public interface Sessions {

	Optional<Session> find(GmId owner, SessionId id);

	/** Nobody else can change the session until the transaction ends. */
	Optional<Session> lock(GmId owner, SessionId id);

	List<Session> ofCampaign(GmId owner, CampaignId campaign);

	/** Reserves the number until the transaction ends. */
	int nextNumber(CampaignId campaign);

	void add(Session session);

	void update(Session session);

	/** Removes its scenes too. */
	void remove(Session session);

	List<SessionId> removeAll(CampaignId campaign);
}
