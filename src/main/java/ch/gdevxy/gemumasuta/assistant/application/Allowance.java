package ch.gdevxy.gemumasuta.assistant.application;

import ch.gdevxy.gemumasuta.assistant.domain.DailyLimitReachedException;
import ch.gdevxy.gemumasuta.assistant.domain.UsageLedger;
import ch.gdevxy.gemumasuta.assistant.domain.Writer;
import ch.gdevxy.gemumasuta.assistant.domain.WriterUnavailableException;
import ch.gdevxy.gemumasuta.shared.GmId;
import java.time.LocalDate;
import java.util.function.Function;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;

/** Reserves the most a request can cost before it starts, and gives back what it did not use, so the limit holds whatever happens. */
@Component
@RequiredArgsConstructor
class Allowance {

	private final Writer writer;
	private final UsageLedger ledger;
	private final AssistantSettings settings;
	private final Desk desk = new Desk();

	/** How many more answers can start, given that each needs room for a repeat. */
	int leftToday(GmId gm) {
		int left = Math.min(settings.dailyCalls() - ledger.usedToday(gm), settings.dailyCallsTogether() - ledger.usedTodayByEverybody());
		return Math.max(0, left - (Pen.MOST_ATTEMPTS - 1));
	}

	/** @param calls the most the work takes when nothing is repeated */
	<T> T spend(GmId gm, int calls, Function<Pen, T> work) {
		if (!writer.available()) {
			throw WriterUnavailableException.notConfigured();
		}
		try (Desk.Place _ = desk.take(gm)) {
			int reserved = calls * Pen.MOST_ATTEMPTS;
			LocalDate day = ledger.take(gm, reserved, settings.dailyLimit()).orElseThrow(DailyLimitReachedException::new);
			Pen pen = new Pen(writer);
			try {
				return work.apply(pen);
			} finally {
				ledger.giveBack(gm, day, reserved - pen.charged());
			}
		}
	}
}
