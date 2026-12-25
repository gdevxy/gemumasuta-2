package ch.gdevxy.gemumasuta.illustration.application;

import ch.gdevxy.gemumasuta.illustration.domain.Picture;
import ch.gdevxy.gemumasuta.illustration.domain.PictureFiles;
import ch.gdevxy.gemumasuta.illustration.domain.Pictures;
import ch.gdevxy.gemumasuta.illustration.domain.PortraitPainter.Painting;
import ch.gdevxy.gemumasuta.shared.GmId;
import ch.gdevxy.gemumasuta.shared.NotFoundException;
import ch.gdevxy.gemumasuta.world.CampaignId;
import java.time.Duration;
import java.time.Instant;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;

/** Keeps each picture's record and file together. Files go first when removing, so a failure can be repeated. */
@Service
@RequiredArgsConstructor
public class Gallery {

	private static final Duration REPLACED_STAYS_FOR = Duration.ofDays(1);

	private final Pictures pictures;
	private final PictureFiles files;

	public record Exhibit(String mediaType, byte[] content) {
	}

	public Exhibit show(UUID id) {
		var picture = pictures.find(id).orElseThrow(() -> new NotFoundException("Picture"));
		var content = files.read(id).orElseThrow(() -> new NotFoundException("Picture"));
		return new Exhibit(picture.format().mediaType(), content);
	}

	Picture hang(GmId gm, CampaignId campaign, UUID person, Painting painting) {
		var picture = new Picture(UUID.randomUUID(), campaign, person, gm, painting.format());
		pictures.add(picture);
		try {
			files.write(picture.id(), painting.content());
		} catch (RuntimeException e) {
			remove(picture);
			throw e;
		}
		return picture;
	}

	/** Keeps showing it for a while, because a running battle may still point at it. */
	void replace(UUID id) {
		pictures.markReplaced(id);
	}

	public void clearReplaced(Instant now) {
		pictures.replacedBefore(now.minus(REPLACED_STAYS_FOR)).forEach(this::remove);
	}

	void clearReplaced(CampaignId campaign, UUID person) {
		pictures.replacedOf(campaign, person).forEach(this::remove);
	}

	public void clear(CampaignId campaign) {
		pictures.ofCampaign(campaign).forEach(this::remove);
	}

	public void clear(CampaignId campaign, UUID person) {
		pictures.ofPerson(campaign, person).forEach(this::remove);
	}

	void remove(Picture picture) {
		files.delete(picture.id());
		pictures.remove(picture);
	}
}
