package ch.gdevxy.gemumasuta.illustration.adapter.in.event;

import ch.gdevxy.gemumasuta.illustration.application.Gallery;
import ch.gdevxy.gemumasuta.world.CampaignRemoved;
import lombok.RequiredArgsConstructor;
import org.springframework.modulith.events.ApplicationModuleListener;
import org.springframework.stereotype.Component;

@Component
@RequiredArgsConstructor
class CampaignCleanUp {

	private final Gallery gallery;

	@ApplicationModuleListener
	void on(CampaignRemoved event) {
		gallery.clear(event.campaignId());
	}
}
