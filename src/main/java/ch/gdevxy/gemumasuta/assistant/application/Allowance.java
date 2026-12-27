package ch.gdevxy.gemumasuta.assistant.application;

import ch.gdevxy.gemumasuta.assistant.domain.DailyLimitReachedException;
import ch.gdevxy.gemumasuta.assistant.domain.UsageLedger;
import ch.gdevxy.gemumasuta.assistant.domain.Writer;
import ch.gdevxy.gemumasuta.assistant.domain.WriterUnavailableException;
import ch.gdevxy.gemumasuta.assistant.domain.Writers;
import ch.gdevxy.gemumasuta.shared.GmId;
import java.time.LocalDate;
import java.util.Optional;
import java.util.function.Function;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;

/** Reserves the most a request can cost before it starts, and gives back what it did not use, so the limit holds whatever happens. */
@Component
@RequiredArgsConstructor
class Allowance {

	private final Writers writers;
	private final UsageLedger ledger;
	private final AssistantSettings settings;
	private final Desk desk = new Desk();

	/** How many more answers can start, given that each needs room for a repeat. */
	int leftToday(GmId gm) {
		return Math.max(0, settings.dailyCalls() - ledger.usedToday(gm) - (Pen.MOST_ATTEMPTS - 1));
	}

	/** @param calls the most the work takes when nothing is repeated */
	<T> T spend(GmId gm, int calls, Function<Pen, T> work) {
		return spend(gm, calls, 0, work);
	}

	/**
	 * What helps but is not needed never keeps anybody from an answer: when the day has no room for it, the work goes on without.
	 *
	 * @param extra calls the work can do without. It asks the pen whether it may
	 */
	<T> T spend(GmId gm, int calls, int extra, Function<Pen, T> work) {
		try (Desk.Place _ = desk.take(gm); Writer writer = writers.of(gm).orElseThrow(WriterUnavailableException::withoutKey)) {
			int needed = calls * Pen.MOST_ATTEMPTS;
			var whole = extra == 0 ? Optional.<LocalDate>empty() : ledger.take(gm, needed + extra, settings.dailyCalls());
			LocalDate day = whole.or(() -> ledger.take(gm, needed, settings.dailyCalls())).orElseThrow(DailyLimitReachedException::new);
			int reserved = whole.isPresent() ? needed + extra : needed;
			Pen pen = new Pen(writer, reserved, whole.isPresent());
			try {
				return work.apply(pen);
			} finally {
				ledger.giveBack(gm, day, reserved - pen.charged());
			}
		}
	}
}
