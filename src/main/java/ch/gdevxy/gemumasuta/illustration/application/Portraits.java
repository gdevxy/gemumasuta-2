package ch.gdevxy.gemumasuta.illustration.application;

import ch.gdevxy.gemumasuta.illustration.domain.PaintingAllowance;
import ch.gdevxy.gemumasuta.illustration.domain.PaintingFailedException;
import ch.gdevxy.gemumasuta.illustration.domain.PaintingLimitReachedException;
import ch.gdevxy.gemumasuta.illustration.domain.PortraitDescription;
import ch.gdevxy.gemumasuta.illustration.domain.PortraitPainter;
import ch.gdevxy.gemumasuta.illustration.domain.PortraitPainter.Painting;
import ch.gdevxy.gemumasuta.ruleset.Rulesets;
import ch.gdevxy.gemumasuta.shared.GmId;
import ch.gdevxy.gemumasuta.shared.NotFoundException;
import ch.gdevxy.gemumasuta.world.CampaignId;
import ch.gdevxy.gemumasuta.world.WorldView;
import ch.gdevxy.gemumasuta.world.WorldView.PersonView;
import ch.gdevxy.gemumasuta.world.Worlds;
import java.time.LocalDate;
import java.time.ZoneOffset;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;

/** Deliberately not transactional: painting takes many seconds and must not hold a database connection. */
@Service
@RequiredArgsConstructor
public class Portraits {

	private final Worlds worlds;
	private final Rulesets rulesets;
	private final PortraitPainter painter;
	private final PaintingAllowance allowance;
	private final Gallery gallery;
	private final IllustrationSettings settings;

	public PersonView paint(GmId gm, CampaignId campaign, UUID personId) {
		var world = worlds.view(gm, campaign);
		var description = PortraitDescription.of(person(world, personId), rulesets.get(world.campaign().game()));
		var painting = paintWithinAllowance(gm, description);
		var picture = gallery.hang(gm, campaign, painting);
		UUID previous;
		try {
			previous = exchangePortrait(gm, campaign, personId, picture.id());
		} catch (RuntimeException e) {
			gallery.remove(picture);
			throw e;
		}
		return discard(previous, gm, campaign, personId);
	}

	public PersonView remove(GmId gm, CampaignId campaign, UUID personId) {
		return discard(exchangePortrait(gm, campaign, personId, null), gm, campaign, personId);
	}

	private Painting paintWithinAllowance(GmId gm, String description) {
		if (!painter.isAvailable()) {
			throw PaintingFailedException.notConfigured();
		}
		var today = LocalDate.now(ZoneOffset.UTC);
		if (!allowance.take(gm, today, settings.paintingsPerDay())) {
			throw new PaintingLimitReachedException(settings.paintingsPerDay());
		}
		try {
			return painter.paint(description);
		} catch (RuntimeException e) {
			allowance.giveBack(gm, today);
			throw e;
		}
	}

	/** Reads the previous portrait only now, because the person may have changed while the painter was busy. */
	private UUID exchangePortrait(GmId gm, CampaignId campaign, UUID personId, UUID picture) {
		var previous = person(worlds.view(gm, campaign), personId).portraitId();
		worlds.givePortrait(gm, campaign, personId, picture);
		return previous;
	}

	private PersonView discard(UUID previous, GmId gm, CampaignId campaign, UUID personId) {
		if (previous != null) {
			gallery.remove(gm, campaign, previous);
		}
		return person(worlds.view(gm, campaign), personId);
	}

	private static PersonView person(WorldView world, UUID id) {
		return world.people().stream().filter(person -> person.id().equals(id)).findFirst()
				.orElseThrow(() -> new NotFoundException("Person"));
	}
}
