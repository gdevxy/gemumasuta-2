package ch.gdevxy.gemumasuta.bookshelf.application;

import static org.assertj.core.api.Assertions.assertThat;

import ch.gdevxy.gemumasuta.shared.GmId;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;
import java.util.concurrent.CompletableFuture;
import java.util.concurrent.TimeUnit;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.Timeout;

@Timeout(10)
class LinesTest {

	private final GmId gm = new GmId(UUID.randomUUID());
	private final Lines lines = new Lines();

	@Test
	void whoever_uses_all_their_places_waits_for_their_own_and_nobody_else_does() throws Exception {
		var mine = takeAll();
		var next = CompletableFuture.supplyAsync(() -> lines.take(gm), Thread::startVirtualThread);

		lines.take(new GmId(UUID.randomUUID())).close();
		assertThat(next).isNotDone();

		mine.getFirst().close();
		next.get(5, TimeUnit.SECONDS).close();
	}

	@Test
	void places_are_free_again_after_use() {
		takeAll().forEach(Lines.Place::close);

		assertThat(takeAll()).hasSize(Lines.EACH);
	}

	private List<Lines.Place> takeAll() {
		var places = new ArrayList<Lines.Place>();
		for (int i = 0; i < Lines.EACH; i++) {
			places.add(lines.take(gm));
		}
		return places;
	}
}
