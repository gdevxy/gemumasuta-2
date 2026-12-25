package ch.gdevxy.gemumasuta.world.application;

import ch.gdevxy.gemumasuta.shared.GmId;
import ch.gdevxy.gemumasuta.shared.NotFoundException;
import ch.gdevxy.gemumasuta.world.CampaignId;
import ch.gdevxy.gemumasuta.world.WorldView.FactView;
import ch.gdevxy.gemumasuta.world.WorldView.Origin;
import ch.gdevxy.gemumasuta.world.domain.Campaign;
import ch.gdevxy.gemumasuta.world.domain.Fact;
import ch.gdevxy.gemumasuta.world.domain.Facts;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@Transactional
@RequiredArgsConstructor
public class FactService {

	private final Facts facts;
	private final CampaignFinder finder;

	/** Answers the fact already kept when the same words were remembered before. */
	public FactView remember(GmId gm, CampaignId id, String text, Origin origin) {
		var campaign = finder.toChange(gm, id);
		var fact = Fact.learned(text, origin);
		var known = facts.all(campaign);
		return Views.of(known.stream().filter(other -> other.text().equals(fact.text())).findFirst()
				.orElseGet(() -> keep(campaign, fact, known.size())));
	}

	public void forget(GmId gm, CampaignId id, UUID fact) {
		if (!facts.remove(finder.toChange(gm, id), fact)) {
			throw new NotFoundException("Fact");
		}
	}

	private Fact keep(Campaign campaign, Fact fact, int alreadyKept) {
		campaign.checkRoomForFacts(alreadyKept + 1);
		facts.add(campaign, fact);
		return fact;
	}
}
