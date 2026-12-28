package ch.gdevxy.gemumasuta.illustration.application;

import ch.gdevxy.gemumasuta.illustration.MapPictures;
import ch.gdevxy.gemumasuta.illustration.PicturesOfPlaces;
import ch.gdevxy.gemumasuta.illustration.domain.PictureEditor;
import ch.gdevxy.gemumasuta.illustration.domain.PlaceDescription;
import ch.gdevxy.gemumasuta.ruleset.Rulesets;
import ch.gdevxy.gemumasuta.shared.GmId;
import ch.gdevxy.gemumasuta.shared.InvalidInputException;
import ch.gdevxy.gemumasuta.world.CampaignId;
import ch.gdevxy.gemumasuta.world.Worlds;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;

@Service
@RequiredArgsConstructor
public class PlacePictures implements MapPictures, PicturesOfPlaces {

	private static final int MOST_PER_CAMPAIGN = 200;
	private static final int MOST_RECENT = 16;

	private final Worlds worlds;
	private final Rulesets rulesets;
	private final Gallery gallery;
	private final UploadedPictures uploaded;
	private final PictureEditor editor;
	private final Map<Darkened, byte[]> recent = new LinkedHashMap<>(MOST_RECENT, 0.75f, true) {
		@Override
		protected boolean removeEldestEntry(Map.Entry<Darkened, byte[]> eldest) {
			return size() > MOST_RECENT;
		}
	};

	public UUID keep(GmId gm, CampaignId campaign, byte[] content) {
		worlds.view(gm, campaign);
		if (gallery.placesOf(campaign) >= MOST_PER_CAMPAIGN) {
			throw new InvalidInputException("This story already has %d pictures of places.".formatted(MOST_PER_CAMPAIGN));
		}
		return gallery.hang(gm, campaign, null, uploaded.accept(content)).id();
	}

	@Override
	public boolean has(GmId gm, CampaignId campaign, UUID picture) {
		return gallery.hasPlace(gm, campaign, picture);
	}

	@Override
	public String describe(GmId gm, CampaignId campaign, Place place) {
		return PlaceDescription.of(place, rulesets.get(worlds.view(gm, campaign).campaign().game()));
	}

	@Override
	public byte[] darkened(GmId owner, UUID picture, List<Area> dark) {
		var wanted = new Darkened(owner, picture, dark);
		var known = uploaded.oneAtATime(() -> recent.get(wanted));
		return known != null ? known : darkened(wanted, gallery.show(owner, picture).content());
	}

	/** Fetching the content stays outside, because it can take long and must not hold up other tables. */
	private byte[] darkened(Darkened wanted, byte[] content) {
		return uploaded.oneAtATime(() -> recent.computeIfAbsent(wanted, _ -> editor.darken(content, wanted.dark())));
	}

	private record Darkened(GmId owner, UUID picture, List<Area> dark) {
	}
}
