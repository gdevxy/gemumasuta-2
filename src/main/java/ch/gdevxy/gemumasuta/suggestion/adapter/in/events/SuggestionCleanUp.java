package ch.gdevxy.gemumasuta.suggestion.adapter.in.events;

import ch.gdevxy.gemumasuta.script.SessionRemoved;
import ch.gdevxy.gemumasuta.shared.AccountRemoved;
import ch.gdevxy.gemumasuta.suggestion.application.Inbox;
import ch.gdevxy.gemumasuta.world.CampaignRemoved;
import lombok.RequiredArgsConstructor;
import org.springframework.modulith.events.ApplicationModuleListener;
import org.springframework.stereotype.Component;

@Component
@RequiredArgsConstructor
class SuggestionCleanUp {

	private final Inbox inbox;

	@ApplicationModuleListener
	void on(AccountRemoved event) {
		inbox.removeAll(event.gm());
	}

	@ApplicationModuleListener
	void on(CampaignRemoved event) {
		inbox.removeAll(event.campaignId());
	}

	@ApplicationModuleListener
	void on(SessionRemoved event) {
		inbox.removeAll(event.sessionId());
	}
}
