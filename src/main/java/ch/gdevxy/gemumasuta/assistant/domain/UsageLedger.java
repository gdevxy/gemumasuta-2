package ch.gdevxy.gemumasuta.assistant.domain;

import ch.gdevxy.gemumasuta.shared.GmId;
import java.time.LocalDate;
import java.util.Optional;

/** Counts calls to the provider per game master and day. */
public interface UsageLedger {

	int usedToday(GmId gm);

	int usedTodayByEverybody();

	/** Reserves all of these calls or none. @return the day they were counted on, empty when they would pass either limit */
	Optional<LocalDate> take(GmId gm, int calls, DailyLimit limit);

	void giveBack(GmId gm, LocalDate day, int calls);
}
