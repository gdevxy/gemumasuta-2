package ch.gdevxy.gemumasuta.illustration.adapter.in.event;

import ch.gdevxy.gemumasuta.illustration.application.Gallery;
import ch.gdevxy.gemumasuta.illustration.domain.PaintingAllowance;
import ch.gdevxy.gemumasuta.shared.AccountRemoved;
import ch.gdevxy.gemumasuta.world.CampaignRemoved;
import ch.gdevxy.gemumasuta.world.PersonRemoved;
import lombok.RequiredArgsConstructor;
import org.springframework.modulith.events.ApplicationModuleListener;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Propagation;

@Component
@RequiredArgsConstructor
class PictureCleanUp {

	private final Gallery gallery;
	private final PaintingAllowance allowance;

	@ApplicationModuleListener
	void on(CampaignRemoved event) {
		gallery.clear(event.campaignId());
	}

	@ApplicationModuleListener
	void on(PersonRemoved event) {
		gallery.clear(event.campaignId(), event.personId());
	}

	@ApplicationModuleListener(propagation = Propagation.NOT_SUPPORTED)
	void on(AccountRemoved event) {
		allowance.forget(event.gm());
		gallery.clear(event.gm());
	}
}
