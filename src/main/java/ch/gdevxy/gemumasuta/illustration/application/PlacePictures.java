package ch.gdevxy.gemumasuta.illustration.application;

import ch.gdevxy.gemumasuta.illustration.MapPictures;
import ch.gdevxy.gemumasuta.illustration.domain.ImageFormat;
import ch.gdevxy.gemumasuta.illustration.domain.PictureEditor;
import ch.gdevxy.gemumasuta.illustration.domain.PortraitPainter.Painting;
import ch.gdevxy.gemumasuta.shared.GmId;
import ch.gdevxy.gemumasuta.shared.InvalidInputException;
import ch.gdevxy.gemumasuta.world.CampaignId;
import ch.gdevxy.gemumasuta.world.Worlds;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.locks.Lock;
import java.util.concurrent.locks.ReentrantLock;
import java.util.function.Supplier;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;

/** Pictures of places that game masters bring themselves. */
@Service
@RequiredArgsConstructor
public class PlacePictures implements MapPictures {

	public static final int LARGEST = 8 * 1024 * 1024;
	private static final int MOST_PER_CAMPAIGN = 200;
	private static final int MOST_RECENT = 16;

	private final Worlds worlds;
	private final Gallery gallery;
	private final PictureEditor editor;
	private final Lock editing = new ReentrantLock();
	private final Map<Darkened, byte[]> recent = new LinkedHashMap<>(MOST_RECENT, 0.75f, true) {
		@Override
		protected boolean removeEldestEntry(Map.Entry<Darkened, byte[]> eldest) {
			return size() > MOST_RECENT;
		}
	};

	public UUID keep(GmId gm, CampaignId campaign, byte[] content) {
		worlds.view(gm, campaign);
		if (content.length > LARGEST) {
			throw new InvalidInputException("This picture is too large. Use one of at most 8 MB.");
		}
		if (gallery.placesOf(campaign) >= MOST_PER_CAMPAIGN) {
			throw new InvalidInputException("This story already has %d pictures of places.".formatted(MOST_PER_CAMPAIGN));
		}
		var picture = ImageFormat.of(content).flatMap(_ -> oneAtATime(() -> editor.redraw(content)))
				.orElseThrow(() -> new InvalidInputException("This picture cannot be opened. Use a JPEG or a PNG."));
		return gallery.hang(gm, campaign, null, new Painting(picture, ImageFormat.JPEG)).id();
	}

	@Override
	public byte[] darkened(GmId owner, UUID picture, List<Area> dark) {
		var wanted = new Darkened(owner, picture, dark);
		var known = oneAtATime(() -> recent.get(wanted));
		return known != null ? known : darkened(wanted, gallery.show(owner, picture).content());
	}

	/** Fetching the content stays outside, because it can take long and must not hold up other tables. */
	private byte[] darkened(Darkened wanted, byte[] content) {
		return oneAtATime(() -> recent.computeIfAbsent(wanted, _ -> editor.darken(content, wanted.dark())));
	}

	/** An open picture takes a lot of memory, and everyone at a table asks for the same one at the same time. */
	private <T> T oneAtATime(Supplier<T> work) {
		editing.lock();
		try {
			return work.get();
		} finally {
			editing.unlock();
		}
	}

	private record Darkened(GmId owner, UUID picture, List<Area> dark) {
	}
}
