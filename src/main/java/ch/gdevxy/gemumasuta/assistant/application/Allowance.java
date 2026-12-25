package ch.gdevxy.gemumasuta.assistant.application;

import ch.gdevxy.gemumasuta.assistant.domain.DailyLimitReachedException;
import ch.gdevxy.gemumasuta.assistant.domain.UsageLedger;
import ch.gdevxy.gemumasuta.assistant.domain.Writer;
import ch.gdevxy.gemumasuta.assistant.domain.WriterUnavailableException;
import ch.gdevxy.gemumasuta.shared.GmId;
import java.time.LocalDate;
import java.util.function.Supplier;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;

/** Counts what a game master asks for. One request counts once, however many calls it takes, and a failed one not at all. */
@Component
@RequiredArgsConstructor
class Allowance {

	private final Writer writer;
	private final UsageLedger ledger;
	private final AssistantSettings settings;

	int leftToday(GmId gm) {
		return Math.max(0, settings.dailyLimit() - ledger.usedToday(gm));
	}

	<T> T spend(GmId gm, Supplier<T> work) {
		if (!writer.available()) {
			throw WriterUnavailableException.notConfigured();
		}
		LocalDate day = ledger.take(gm, settings.dailyLimit()).orElseThrow(() -> new DailyLimitReachedException(settings.dailyLimit()));
		boolean done = false;
		try {
			T result = work.get();
			done = true;
			return result;
		} finally {
			if (!done) {
				ledger.giveBack(gm, day);
			}
		}
	}
}
