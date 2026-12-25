package ch.gdevxy.gemumasuta.assistant.domain;

import ch.gdevxy.gemumasuta.shared.GmId;
import java.time.LocalDate;
import java.util.Optional;

public interface UsageLedger {

	int usedToday(GmId gm);

	/** Counts one use, unless the limit is reached. @return the day it was counted on, empty at the limit */
	Optional<LocalDate> take(GmId gm, int limit);

	void giveBack(GmId gm, LocalDate day);
}
