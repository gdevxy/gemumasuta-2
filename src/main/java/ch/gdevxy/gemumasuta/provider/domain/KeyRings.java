package ch.gdevxy.gemumasuta.provider.domain;

import ch.gdevxy.gemumasuta.provider.AiProvider;
import ch.gdevxy.gemumasuta.provider.Job;
import ch.gdevxy.gemumasuta.shared.GmId;
import java.util.Map;

public interface KeyRings {

	KeyRing of(GmId gm);

	/** A key that takes the place of another one keeps its age. */
	void put(GmId gm, AiProvider provider, ApiKey key);

	/** Forgets the wishes for this provider too, so that a key added later changes nothing by itself. */
	void remove(GmId gm, AiProvider provider);

	void removeAll(GmId gm);

	/** Skips a provider whose key is gone, so that no wish outlives its key. */
	void wish(GmId gm, Map<Job, AiProvider> wishes);
}
