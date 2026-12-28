package ch.gdevxy.gemumasuta.world.adapter.in.events;

import ch.gdevxy.gemumasuta.shared.AccountRemoved;
import ch.gdevxy.gemumasuta.world.application.CampaignService;
import lombok.RequiredArgsConstructor;
import org.springframework.modulith.events.ApplicationModuleListener;
import org.springframework.stereotype.Component;

@Component
@RequiredArgsConstructor
class WorldCleanUp {

	private final CampaignService campaigns;

	@ApplicationModuleListener
	void on(AccountRemoved event) {
		campaigns.removeAll(event.gm());
	}
}
