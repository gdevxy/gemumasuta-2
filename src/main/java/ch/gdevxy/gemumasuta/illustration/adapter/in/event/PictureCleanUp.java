package ch.gdevxy.gemumasuta.illustration.adapter.in.event;

import ch.gdevxy.gemumasuta.illustration.application.Gallery;
import ch.gdevxy.gemumasuta.illustration.domain.PaintingAllowance;
import ch.gdevxy.gemumasuta.shared.AccountRemoved;
import ch.gdevxy.gemumasuta.world.CampaignRemoved;
import ch.gdevxy.gemumasuta.world.PersonRemoved;
import ch.gdevxy.gemumasuta.world.PlayerRemoved;
import lombok.RequiredArgsConstructor;
import org.springframework.scheduling.annotation.Async;
import org.springframework.stereotype.Component;
import org.springframework.transaction.event.TransactionalEventListener;

/**
 * Deleting files must not hold a database connection, so these are no {@code @ApplicationModuleListener}.
 * Its {@code @Transactional} keeps the first connection until the method ends, even with NOT_SUPPORTED.
 */
@Component
@RequiredArgsConstructor
class PictureCleanUp {

	private final Gallery gallery;
	private final PaintingAllowance allowance;

	@Async
	@TransactionalEventListener
	void on(CampaignRemoved event) {
		gallery.clear(event.campaignId());
	}

	@Async
	@TransactionalEventListener
	void on(PersonRemoved event) {
		gallery.clear(event.campaignId(), event.personId());
	}

	@Async
	@TransactionalEventListener
	void on(PlayerRemoved event) {
		gallery.clear(event.campaignId(), event.playerId());
	}

	@Async
	@TransactionalEventListener
	void on(AccountRemoved event) {
		allowance.forget(event.gm());
		gallery.clear(event.gm());
	}
}
