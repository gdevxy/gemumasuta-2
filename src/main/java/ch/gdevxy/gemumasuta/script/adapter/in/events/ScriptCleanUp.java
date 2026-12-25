package ch.gdevxy.gemumasuta.script.adapter.in.events;

import ch.gdevxy.gemumasuta.script.application.ScriptService;
import ch.gdevxy.gemumasuta.world.CampaignRemoved;
import lombok.RequiredArgsConstructor;
import org.springframework.modulith.events.ApplicationModuleListener;
import org.springframework.stereotype.Component;

@Component
@RequiredArgsConstructor
class ScriptCleanUp {

	private final ScriptService scripts;

	@ApplicationModuleListener
	void on(CampaignRemoved event) {
		scripts.removeAll(event.campaignId());
	}
}
