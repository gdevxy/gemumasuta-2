package ch.gdevxy.gemumasuta.world.application;

import ch.gdevxy.gemumasuta.ruleset.GameKey;
import ch.gdevxy.gemumasuta.shared.GmId;
import ch.gdevxy.gemumasuta.world.CampaignId;
import ch.gdevxy.gemumasuta.world.CampaignRemoved;
import ch.gdevxy.gemumasuta.world.WorldView.CampaignView;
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
		campaigns.remove(finder.toChange(gm, id));
		events.publishEvent(new CampaignRemoved(id));
	}
}
