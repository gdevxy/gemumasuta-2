package ch.gdevxy.gemumasuta.world.application;

import ch.gdevxy.gemumasuta.shared.GmId;
import ch.gdevxy.gemumasuta.shared.NotFoundException;
import ch.gdevxy.gemumasuta.world.CampaignId;
import ch.gdevxy.gemumasuta.world.domain.Campaign;
import ch.gdevxy.gemumasuta.world.domain.Campaigns;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;

@Component
@RequiredArgsConstructor
class CampaignFinder {

	private final Campaigns campaigns;

	Campaign toRead(GmId gm, CampaignId id) {
		return campaigns.find(gm, id).orElseThrow(CampaignFinder::notFound);
	}

	Campaign toChange(GmId gm, CampaignId id) {
		return campaigns.findToChange(gm, id).orElseThrow(CampaignFinder::notFound);
	}

	private static NotFoundException notFound() {
		return new NotFoundException("Campaign");
	}
}
