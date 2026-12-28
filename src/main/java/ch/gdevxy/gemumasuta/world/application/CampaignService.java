package ch.gdevxy.gemumasuta.world.application;

import ch.gdevxy.gemumasuta.ruleset.GameKey;
import ch.gdevxy.gemumasuta.shared.GmId;
import ch.gdevxy.gemumasuta.shared.NotFoundException;
import ch.gdevxy.gemumasuta.world.CampaignId;
import ch.gdevxy.gemumasuta.world.CampaignRemoved;
import ch.gdevxy.gemumasuta.world.PlayerPortrayed;
import ch.gdevxy.gemumasuta.world.PlayerRemoved;
import ch.gdevxy.gemumasuta.world.WorldView.CampaignView;
import ch.gdevxy.gemumasuta.world.domain.Campaign;
import ch.gdevxy.gemumasuta.world.domain.CampaignCard;
import ch.gdevxy.gemumasuta.world.domain.CampaignDetails;
import ch.gdevxy.gemumasuta.world.domain.Campaigns;
import ch.gdevxy.gemumasuta.world.domain.Party;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import java.util.function.Function;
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

	/** @param details what is written now, given who played until now */
	public CampaignView revise(GmId gm, CampaignId id, GameKey game, Function<Party, CampaignDetails> details, long readVersion) {
		var campaign = finder.toChange(gm, id);
		var party = campaign.details().party();
		var revised = campaign.revise(game, details.apply(party), readVersion);
		campaigns.update(revised);
		party.missingIn(revised.details().party()).forEach(player -> events.publishEvent(new PlayerRemoved(id, player.id())));
		return Views.of(revised);
	}

	Optional<UUID> givePlayerPortrait(GmId gm, CampaignId id, UUID player, UUID picture) {
		var campaign = finder.toChange(gm, id);
		var found = campaign.details().party().find(player).orElseThrow(() -> new NotFoundException("Player"));
		campaigns.updateQuietly(campaign.withPortrait(player, picture));
		events.publishEvent(new PlayerPortrayed(id, player));
		return Optional.ofNullable(found.portrait());
	}

	public void pin(GmId gm, CampaignId id, boolean pinned) {
		if (!campaigns.pin(gm, id, pinned)) {
			throw CampaignFinder.notFound();
		}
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
