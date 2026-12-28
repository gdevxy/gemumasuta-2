package ch.gdevxy.gemumasuta.illustration.domain;

import ch.gdevxy.gemumasuta.shared.GmId;
import java.time.LocalDate;

/** Counts paintings per game master and day. */
public interface PaintingAllowance {

	/** @return false when the limit is already reached, and then nothing is counted */
	boolean take(GmId gm, LocalDate day, int each);

	/** Gives back what was taken for a painting nobody has to pay for. */
	void giveBack(GmId gm, LocalDate day);

	void forget(GmId gm);
}
