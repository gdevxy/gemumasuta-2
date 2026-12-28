package ch.gdevxy.gemumasuta.suggestion.domain;

import ch.gdevxy.gemumasuta.script.SessionId;
import ch.gdevxy.gemumasuta.shared.GmId;
import ch.gdevxy.gemumasuta.world.CampaignId;
import java.util.List;
import java.util.Optional;

public interface Suggestions {

	/** Makes everything else that arrives for this game master wait until the transaction ends. */
	void reserve(GmId gm);

	/** Makes everyone else who adds or removes suggestions for the campaign wait until the transaction ends. */
	void reserve(CampaignId campaign);

	/** Newest first. */
	List<Summary> summaries(GmId gm);

	Load load(GmId gm);

	Optional<Suggestion> find(GmId gm, SuggestionId id);

	/** Nobody else can change, keep or discard the suggestion until the transaction ends. */
	Optional<Suggestion> lock(GmId gm, SuggestionId id);

	/** One that still waits and arrived with exactly this, whatever was added to it since. */
	Optional<Suggestion> findSame(GmId gm, Meant meant, Delivery delivery);

	void add(Suggestion suggestion, Meant meant, Delivery delivery);

	boolean wasAdded(Suggestion suggestion, Parcel addition);

	void update(Suggestion suggestion, Parcel addition);

	/** @return false when there is no such suggestion */
	boolean remove(GmId gm, SuggestionId id);

	void removeAll(GmId gm);

	void removeAll(CampaignId campaign);

	void removeAll(SessionId session);
}
