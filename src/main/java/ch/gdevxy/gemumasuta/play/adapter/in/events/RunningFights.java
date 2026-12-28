package ch.gdevxy.gemumasuta.play.adapter.in.events;

import ch.gdevxy.gemumasuta.play.application.BattleService;
import ch.gdevxy.gemumasuta.world.PlayerPortrayed;
import ch.gdevxy.gemumasuta.world.PlayerRemoved;
import lombok.RequiredArgsConstructor;
import org.springframework.modulith.events.ApplicationModuleListener;
import org.springframework.stereotype.Component;

@Component
@RequiredArgsConstructor
class RunningFights {

	private final BattleService battles;

	@ApplicationModuleListener
	void on(PlayerPortrayed event) {
		battles.portray(event.campaignId());
	}

	@ApplicationModuleListener
	void on(PlayerRemoved event) {
		battles.portray(event.campaignId());
	}
}
