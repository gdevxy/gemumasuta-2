package ch.gdevxy.gemumasuta.script.adapter.in.events;

import ch.gdevxy.gemumasuta.bookshelf.BookRemoved;
import ch.gdevxy.gemumasuta.script.application.PinService;
import ch.gdevxy.gemumasuta.script.application.ScriptService;
import ch.gdevxy.gemumasuta.world.CampaignRemoved;
import lombok.RequiredArgsConstructor;
import org.springframework.modulith.events.ApplicationModuleListener;
import org.springframework.stereotype.Component;

@Component
@RequiredArgsConstructor
class ScriptCleanUp {

	private final ScriptService scripts;
	private final PinService pins;

	@ApplicationModuleListener
	void on(CampaignRemoved event) {
		scripts.removeAll(event.campaignId());
		pins.forget(event.campaignId());
	}

	@ApplicationModuleListener
	void on(BookRemoved event) {
		pins.forget(event.bookId());
	}
}
