package ch.gdevxy.gemumasuta.world.application;

import ch.gdevxy.gemumasuta.ruleset.GameKey;
import ch.gdevxy.gemumasuta.shared.GmId;
import ch.gdevxy.gemumasuta.world.CampaignId;
import ch.gdevxy.gemumasuta.world.CampaignRemoved;
import ch.gdevxy.gemumasuta.world.WorldView.CampaignView;
import ch.gdevxy.gemumasuta.world.domain.Campaign;
import ch.gdevxy.gemumasuta.world.domain.CampaignCard;
import ch.gdevxy.gemumasuta.world.domain.CampaignDetails;
import ch.gdevxy.gemumasuta.world.domain.Campaigns;
import java.util.List;
import lombok.RequiredArgsConstructor;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@Transactional
@RequiredArgsConstructor
public class CampaignService {

	private final Campaigns campaigns;
	private final CampaignFinder finder;
	private final ApplicationEventPublisher events;

	@Transactional(readOnly = true)
	public List<CampaignCard> list(GmId gm) {
		return campaigns.cards(gm);
	}

	public CampaignView revise(GmId gm, CampaignId id, GameKey game, CampaignDetails details, long readVersion) {
		var revised = finder.toChange(gm, id).revise(game, details, readVersion);
		campaigns.update(revised);
		return Views.of(revised);
	}

	public void remove(GmId gm, CampaignId id) {
		remove(finder.toChange(gm, id));
	}

	/** Leaves out what somebody else removes at the same moment. */
	public void removeAll(GmId gm) {
		campaigns.cards(gm).forEach(card -> campaigns.findToChange(gm, card.id()).ifPresent(this::remove));
	}

	private void remove(Campaign campaign) {
		campaigns.remove(campaign);
		events.publishEvent(new CampaignRemoved(campaign.id()));
	}
}
