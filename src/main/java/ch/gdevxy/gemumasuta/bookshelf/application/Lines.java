package ch.gdevxy.gemumasuta.bookshelf.application;

import ch.gdevxy.gemumasuta.shared.GmId;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.Semaphore;

/** Lets each game master send a few pieces at the same time. Whoever sends more waits for their own, and never for somebody else's. */
class Lines {

	static final int EACH = 4;

	private final Map<GmId, Line> lines = new ConcurrentHashMap<>();

	private static final class Line {

		private final Semaphore places = new Semaphore(EACH, true);
		private int users;
	}

	/** Free again when closed. */
	interface Place extends AutoCloseable {

		@Override
		void close();
	}

	Place take(GmId gm) {
		var line = lines.compute(gm, (_, known) -> {
			var used = known == null ? new Line() : known;
			used.users++;
			return used;
		});
		line.places.acquireUninterruptibly();
		return () -> {
			line.places.release();
			lines.computeIfPresent(gm, (_, used) -> --used.users == 0 ? null : used);
		};
	}
}
