package ch.gdevxy.gemumasuta.illustration.application;

import ch.gdevxy.gemumasuta.illustration.PictureUsers;
import ch.gdevxy.gemumasuta.illustration.domain.Picture;
import ch.gdevxy.gemumasuta.illustration.domain.PictureFiles;
import ch.gdevxy.gemumasuta.illustration.domain.Pictures;
import ch.gdevxy.gemumasuta.illustration.domain.PortraitPainter.Painting;
import ch.gdevxy.gemumasuta.shared.GmId;
import ch.gdevxy.gemumasuta.shared.InvalidInputException;
import ch.gdevxy.gemumasuta.shared.NotFoundException;
import ch.gdevxy.gemumasuta.world.CampaignId;
import java.time.Duration;
import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import java.util.stream.Collectors;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.support.TransactionOperations;

/** Keeps each picture's record and file together. When a file cannot be removed its record stays, so that it can be repeated. */
@Service
@RequiredArgsConstructor
public class Gallery {

	private static final Duration REPLACED_STAYS_FOR = Duration.ofDays(1);
	private static final Duration UNUSED_STAYS_FOR = Duration.ofDays(1);
	private static final long MEGABYTE = 1024 * 1024;
	private static final long ROOM = 2048 * MEGABYTE;

	private final Pictures pictures;
	private final PictureFiles files;
	private final List<PictureUsers> users;
	private final TransactionOperations transaction;

	public record Exhibit(String mediaType, byte[] content) {
	}

	public Exhibit show(UUID id) {
		return show(pictures.find(id));
	}

	Exhibit show(GmId owner, UUID id) {
		return show(pictures.find(id).filter(picture -> picture.owner().equals(owner)));
	}

	private Exhibit show(Optional<Picture> found) {
		var picture = found.orElseThrow(() -> new NotFoundException("Picture"));
		var content = files.read(picture.id()).orElseThrow(() -> new NotFoundException("Picture"));
		return new Exhibit(picture.format().mediaType(), content);
	}

	Picture hang(GmId gm, CampaignId campaign, UUID person, Painting painting) {
		var picture = new Picture(UUID.randomUUID(), campaign, person, gm, painting.format());
		transaction.executeWithoutResult(_ -> add(picture, painting.content().length));
		try {
			files.write(picture.id(), painting.content());
		} catch (RuntimeException e) {
			abandon(picture, e);
			throw e;
		}
		if (!pictures.isStillThere(picture.id())) {
			files.delete(picture.id());
			throw new NotFoundException("Campaign");
		}
		return picture;
	}

	private void add(Picture picture, long size) {
		pictures.reserve(picture.owner());
		requireRoom(picture.owner(), size);
		pictures.add(picture, size);
	}

	/** Refuses once no picture at all would fit. How large the next one is may only be known when it is painted and paid for. */
	void requireRoom(GmId gm) {
		requireRoom(gm, 1);
	}

	private void requireRoom(GmId gm, long size) {
		var used = pictures.bytes(gm);
		if (used + size > ROOM) {
			throw new InvalidInputException("There is not enough room for this picture. You have %d MB left of %d GB."
					.formatted(Math.max(0, ROOM - used) / MEGABYTE, ROOM / MEGABYTE / 1024));
		}
	}

	/** When the files cannot be reached at all, the regular clean-up tries again later. */
	private void abandon(Picture picture, RuntimeException reason) {
		try {
			remove(picture);
		} catch (RuntimeException e) {
			reason.addSuppressed(e);
			pictures.markReplaced(picture.id());
		}
	}

	long placesOf(CampaignId campaign) {
		return pictures.ofCampaign(campaign).stream().filter(picture -> picture.person() == null).count();
	}

	/** Counts the ones that were replaced lately too, because they are still kept. */
	long peopleOf(CampaignId campaign) {
		return pictures.ofCampaign(campaign).stream().filter(picture -> picture.person() != null).count();
	}

	/** Keeps showing it for a while, because a running battle may still point at it. */
	void replace(UUID id) {
		pictures.markReplaced(id);
	}

	public void clearReplaced(Instant now) {
		pictures.replacedBefore(now.minus(REPLACED_STAYS_FOR)).forEach(this::remove);
	}

	/** What was brought in lately stays, because its scene may not be stored yet. */
	public void clearUnusedPlaces(Instant now) {
		if (users.isEmpty()) {
			return;
		}
		var places = pictures.placesAddedBefore(now.minus(UNUSED_STAYS_FOR));
		var ids = places.stream().map(Picture::id).toList();
		var used = users.stream().flatMap(user -> user.inUse(ids).stream()).collect(Collectors.toSet());
		places.stream().filter(picture -> !used.contains(picture.id())).forEach(this::remove);
	}

	void clearReplaced(CampaignId campaign, UUID person) {
		pictures.replacedOf(campaign, person).forEach(this::remove);
	}

	/** Each picture on its own, so that what is done stays done when the storage fails. */
	public void clear(GmId owner) {
		pictures.ofOwner(owner).forEach(this::remove);
	}

	public void clear(CampaignId campaign) {
		pictures.ofCampaign(campaign).forEach(this::remove);
	}

	public void clear(CampaignId campaign, UUID person) {
		pictures.ofPerson(campaign, person).forEach(this::remove);
	}

	/** The record first: whoever is still writing the file then sees that it is gone, and deletes the file again. */
	void remove(Picture picture) {
		transaction.executeWithoutResult(_ -> {
			pictures.remove(picture);
			files.delete(picture.id());
		});
	}
}
