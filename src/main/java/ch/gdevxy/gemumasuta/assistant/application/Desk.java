package ch.gdevxy.gemumasuta.assistant.application;

import ch.gdevxy.gemumasuta.assistant.domain.TooMuchAtOnceException;
import ch.gdevxy.gemumasuta.shared.GmId;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;

/** Lets each game master ask for a few things at the same time. Lives in memory, like the rest of the single instance. */
class Desk {

	private static final int PLACES = 2;

	private final Map<GmId, Integer> taken = new ConcurrentHashMap<>();

	/** Free again when closed. */
	interface Place extends AutoCloseable {

		@Override
		void close();
	}

	Place take(GmId gm) {
		taken.compute(gm, (_, places) -> {
			int before = places == null ? 0 : places;
			if (before == PLACES) {
				throw new TooMuchAtOnceException();
			}
			return before + 1;
		});
		return () -> taken.computeIfPresent(gm, (_, places) -> places == 1 ? null : places - 1);
	}
}
