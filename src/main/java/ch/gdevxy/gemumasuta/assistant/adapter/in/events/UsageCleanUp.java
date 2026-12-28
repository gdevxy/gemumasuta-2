package ch.gdevxy.gemumasuta.assistant.adapter.in.events;

import ch.gdevxy.gemumasuta.assistant.domain.UsageLedger;
import ch.gdevxy.gemumasuta.shared.AccountRemoved;
import lombok.RequiredArgsConstructor;
import org.springframework.modulith.events.ApplicationModuleListener;
import org.springframework.stereotype.Component;

@Component
@RequiredArgsConstructor
class UsageCleanUp {

	private final UsageLedger ledger;

	@ApplicationModuleListener
	void on(AccountRemoved event) {
		ledger.forget(event.gm());
	}
}
