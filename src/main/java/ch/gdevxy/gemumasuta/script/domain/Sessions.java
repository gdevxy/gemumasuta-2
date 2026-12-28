package ch.gdevxy.gemumasuta.script.domain;

import ch.gdevxy.gemumasuta.script.SessionId;
import ch.gdevxy.gemumasuta.shared.GmId;
import ch.gdevxy.gemumasuta.world.CampaignId;
import java.util.List;
import java.util.Optional;

public interface Sessions {

	Optional<Session> find(GmId owner, SessionId id);

	/** @return false when there is no such session. Otherwise nobody can remove it until the transaction ends */
	boolean hold(GmId owner, SessionId id);

	/** Nobody else can change the session until the transaction ends. */
	Optional<Session> lock(GmId owner, SessionId id);

	List<Session> ofCampaign(GmId owner, CampaignId campaign);

	/** Makes everyone else who adds or removes sessions of the campaign wait until the transaction ends. */
	void reserve(CampaignId campaign);

	/** Makes everyone else who adds sessions of this game master wait until the transaction ends. Always after the campaign. */
	void reserve(GmId owner);

	int count(CampaignId campaign);

	int count(GmId owner);

	int nextNumber(CampaignId campaign);

	void add(Session session);

	void update(Session session);

	/** Removes its scenes too. */
	void remove(Session session);

	List<SessionId> removeAll(CampaignId campaign);

	List<SessionId> removeAll(GmId owner);
}
