package ch.gdevxy.gemumasuta.play.adapter.in.events;

import ch.gdevxy.gemumasuta.play.application.EveningService;
import ch.gdevxy.gemumasuta.script.SessionRemoved;
import ch.gdevxy.gemumasuta.shared.AccountRemoved;
import ch.gdevxy.gemumasuta.world.CampaignRemoved;
import lombok.RequiredArgsConstructor;
import org.springframework.modulith.events.ApplicationModuleListener;
import org.springframework.stereotype.Component;

@Component
@RequiredArgsConstructor
class PlayCleanUp {

	private final EveningService evenings;

	@ApplicationModuleListener
	void on(SessionRemoved event) {
		evenings.removeAll(event.sessionId());
	}

	@ApplicationModuleListener
	void on(CampaignRemoved event) {
		evenings.removeAll(event.campaignId());
	}

	/** Most of it goes with the stories. This is for what was still being stored then, or could not be removed. */
	@ApplicationModuleListener
	void on(AccountRemoved event) {
		evenings.removeAll(event.gm());
	}
}
