package ch.gdevxy.gemumasuta.provider.adapter.in.events;

import ch.gdevxy.gemumasuta.provider.domain.KeyRings;
import ch.gdevxy.gemumasuta.shared.AccountRemoved;
import lombok.RequiredArgsConstructor;
import org.springframework.modulith.events.ApplicationModuleListener;
import org.springframework.stereotype.Component;

@Component
@RequiredArgsConstructor
class KeyCleanUp {

	private final KeyRings keyRings;

	@ApplicationModuleListener
	void on(AccountRemoved event) {
		keyRings.removeAll(event.gm());
	}
}
