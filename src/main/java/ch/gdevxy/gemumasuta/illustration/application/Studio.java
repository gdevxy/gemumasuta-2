package ch.gdevxy.gemumasuta.illustration.application;

import ch.gdevxy.gemumasuta.illustration.domain.PaintingAllowance;
import ch.gdevxy.gemumasuta.illustration.domain.PaintingFailedException;
import ch.gdevxy.gemumasuta.illustration.domain.PaintingLimitReachedException;
import ch.gdevxy.gemumasuta.illustration.domain.PortraitPainter;
import ch.gdevxy.gemumasuta.illustration.domain.PortraitPainter.Painting;
import ch.gdevxy.gemumasuta.illustration.domain.PortraitPainters;
import ch.gdevxy.gemumasuta.provider.AiProvider;
import ch.gdevxy.gemumasuta.shared.GmId;
import java.time.LocalDate;
import java.time.ZoneOffset;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;

/** Has portraits painted, within what one game master may use. */
@Service
@RequiredArgsConstructor
class Studio {

	private static final int AT_ONCE = 2;

	private final PortraitPainters painters;
	private final PaintingAllowance allowance;
	private final IllustrationSettings settings;
	private final Map<GmId, Integer> beingPainted = new ConcurrentHashMap<>();

	/** @param wanted who paints, or null for the game master's own choice */
	Painting paint(GmId gm, AiProvider wanted, String description) {
		beingPainted.compute(gm, (_, running) -> oneMore(running));
		try (var painter = painters.of(gm, wanted).orElseThrow(() -> withoutKey(wanted))) {
			return paintWithinAllowance(gm, painter, description);
		} finally {
			beingPainted.computeIfPresent(gm, (_, running) -> running == 1 ? null : running - 1);
		}
	}

	private static PaintingFailedException withoutKey(AiProvider wanted) {
		return wanted == null ? PaintingFailedException.withoutKey() : PaintingFailedException.withoutKeyFor(wanted);
	}

	private static int oneMore(Integer running) {
		if (running == null) {
			return 1;
		}
		if (running >= AT_ONCE) {
			throw PaintingLimitReachedException.atOnce();
		}
		return running + 1;
	}

	private Painting paintWithinAllowance(GmId gm, PortraitPainter painter, String description) {
		var today = LocalDate.now(ZoneOffset.UTC);
		if (!allowance.take(gm, today, settings.paintingsPerDay())) {
			throw PaintingLimitReachedException.today(settings.paintingsPerDay());
		}
		try {
			return painter.paint(description);
		} catch (PaintingFailedException e) {
			if (e.isFree()) {
				allowance.giveBack(gm, today);
			}
			throw e;
		}
	}
}
