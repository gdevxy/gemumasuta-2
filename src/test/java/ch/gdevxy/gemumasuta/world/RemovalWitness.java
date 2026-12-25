package ch.gdevxy.gemumasuta.world;

import java.util.HashSet;
import java.util.Set;
import org.springframework.boot.test.context.TestComponent;
import org.springframework.context.event.EventListener;
import org.springframework.transaction.support.TransactionSynchronizationManager;

/** Remembers the campaigns whose removal was announced while it could still be rolled back. */
@TestComponent
class RemovalWitness {

	private final Set<CampaignId> announcedInTransaction = new HashSet<>();

	@EventListener
	void on(CampaignRemoved removed) {
		if (TransactionSynchronizationManager.isActualTransactionActive()) {
			announcedInTransaction.add(removed.campaignId());
		}
	}

	boolean heardOf(CampaignId campaign) {
		return announcedInTransaction.contains(campaign);
	}
}
