package ch.gdevxy.gemumasuta.illustration.application;

import ch.gdevxy.gemumasuta.illustration.domain.Picture;
import ch.gdevxy.gemumasuta.illustration.domain.PortraitPainter.Painting;
import ch.gdevxy.gemumasuta.shared.GmId;
import ch.gdevxy.gemumasuta.shared.InvalidInputException;
import ch.gdevxy.gemumasuta.world.CampaignId;
import java.util.Optional;
import java.util.UUID;
import java.util.function.Function;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;

/** Exchanges the portraits of a campaign, of its people and of its players alike. {@code give} answers the portrait that was there before. */
@Component
@RequiredArgsConstructor
class PortraitWall {

	private static final int MOST_PER_CAMPAIGN = 500;

	private final Gallery gallery;

	void requireRoomForAnother(CampaignId campaign) {
		if (gallery.portraitsOf(campaign) >= MOST_PER_CAMPAIGN) {
			throw new InvalidInputException("This story already has %d pictures of people. Remove some, or try again tomorrow.".formatted(MOST_PER_CAMPAIGN));
		}
	}

	void hang(GmId gm, CampaignId campaign, UUID sitter, Painting painting, Function<UUID, Optional<UUID>> give) {
		give(gallery.hang(gm, campaign, sitter, painting), give).ifPresent(gallery::replace);
	}

	void takeDown(CampaignId campaign, UUID sitter, Function<UUID, Optional<UUID>> give) {
		give.apply(null).ifPresent(gallery::replace);
		gallery.clearReplaced(campaign, sitter);
	}

	private Optional<UUID> give(Picture picture, Function<UUID, Optional<UUID>> give) {
		try {
			return give.apply(picture.id());
		} catch (RuntimeException e) {
			gallery.remove(picture);
			throw e;
		}
	}
}
