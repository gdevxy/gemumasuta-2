package ch.gdevxy.gemumasuta.illustration.application;

import ch.gdevxy.gemumasuta.illustration.domain.Picture;
import ch.gdevxy.gemumasuta.illustration.domain.PictureFiles;
import ch.gdevxy.gemumasuta.illustration.domain.Pictures;
import ch.gdevxy.gemumasuta.illustration.domain.PortraitPainter.Painting;
import ch.gdevxy.gemumasuta.shared.GmId;
import ch.gdevxy.gemumasuta.shared.NotFoundException;
import ch.gdevxy.gemumasuta.world.CampaignId;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;

/** Keeps each picture's record and file together. Files go first when removing, so a failure can be repeated. */
@Service
@RequiredArgsConstructor
public class Gallery {

	private final Pictures pictures;
	private final PictureFiles files;

	public record Exhibit(String mediaType, byte[] content) {
	}

	public Exhibit show(UUID id) {
		var picture = pictures.find(id).orElseThrow(() -> new NotFoundException("Picture"));
		var content = files.read(id).orElseThrow(() -> new NotFoundException("Picture"));
		return new Exhibit(picture.format().mediaType(), content);
	}

	Picture hang(GmId gm, CampaignId campaign, Painting painting) {
		var picture = new Picture(UUID.randomUUID(), campaign, gm, painting.format());
		pictures.add(picture);
		try {
			files.write(picture.id(), painting.content());
		} catch (RuntimeException e) {
			remove(picture);
			throw e;
		}
		return picture;
	}

	void remove(GmId gm, CampaignId campaign, UUID id) {
		pictures.find(id)
				.filter(picture -> picture.owner().equals(gm) && picture.campaign().equals(campaign))
				.ifPresent(this::remove);
	}

	public void clear(CampaignId campaign) {
		pictures.ofCampaign(campaign).forEach(this::remove);
	}

	void remove(Picture picture) {
		files.delete(picture.id());
		pictures.remove(picture);
	}
}
