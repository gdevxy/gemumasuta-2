package ch.gdevxy.gemumasuta.play.application;

import ch.gdevxy.gemumasuta.play.domain.Battle;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;

/** Tells the players' screens about a change once it is committed. */
@Component
@RequiredArgsConstructor
class TableAnnouncer {

	private final TableAudience audience;

	void changed(Battle battle) {
		var state = new TableState(battle.version() + 1, battle.asPlayersSeeIt());
		afterCommit(() -> audience.show(battle.tableCode(), state));
	}

	void closed(Battle battle) {
		afterCommit(() -> audience.close(battle.tableCode()));
	}

	private static void afterCommit(Runnable announcement) {
		TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
			@Override
			public void afterCommit() {
				announcement.run();
			}
		});
	}
}
