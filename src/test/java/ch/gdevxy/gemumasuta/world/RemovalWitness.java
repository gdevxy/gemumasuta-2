package ch.gdevxy.gemumasuta.world;

import java.util.HashSet;
import java.util.Set;
import org.springframework.boot.test.context.TestComponent;
import org.springframework.context.event.EventListener;
import org.springframework.transaction.support.TransactionSynchronizationManager;

/** Remembers the campaigns and people whose removal was announced while it could still be rolled back. */
@TestComponent
class RemovalWitness {

	private final Set<Object> announcedInTransaction = new HashSet<>();

	@EventListener
	void on(CampaignRemoved removed) {
		if (TransactionSynchronizationManager.isActualTransactionActive()) {
			announcedInTransaction.add(removed.campaignId());
		}
	}

	@EventListener
	void on(PersonRemoved removed) {
		if (TransactionSynchronizationManager.isActualTransactionActive()) {
			announcedInTransaction.add(removed);
		}
	}

	@EventListener
	void on(PlayerRemoved removed) {
		if (TransactionSynchronizationManager.isActualTransactionActive()) {
			announcedInTransaction.add(removed);
		}
	}

	boolean heardOf(CampaignId campaign) {
		return announcedInTransaction.contains(campaign);
	}

	boolean heardOf(PersonRemoved person) {
		return announcedInTransaction.contains(person);
	}

	boolean heardOf(PlayerRemoved player) {
		return announcedInTransaction.contains(player);
	}
}
