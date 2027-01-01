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
import java.util.concurrent.Semaphore;
import java.util.stream.Collectors;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.support.TransactionOperations;

/**
 * Keeps each picture's record and file together. A picture goes in one short transaction, which also notes its file.
 * The file goes afterwards and without a transaction, because the storage can be slow. What fails there is repeated from the note.
 */
@Slf4j
@Service
@RequiredArgsConstructor
public class Gallery {

	private static final Duration REPLACED_STAYS_FOR = Duration.ofDays(1);
	private static final Duration UNUSED_STAYS_FOR = Duration.ofDays(1);
	private static final long MEGABYTE = 1024 * 1024;
	private static final long ROOM = 2048 * MEGABYTE;
	private static final long LARGE_PAINTING = 12 * MEGABYTE;
	private static final int CLEARING_AT_ONCE = 4;

	private final Pictures pictures;
	private final PictureFiles files;
	private final List<PictureUsers> users;
	private final TransactionOperations transaction;
	private final Semaphore clearing = new Semaphore(CLEARING_AT_ONCE);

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
			deleteFile(picture.id(), Instant.now());
			throw new NotFoundException("Campaign");
		}
		return picture;
	}

	private void add(Picture picture, long size) {
		pictures.reserve(picture.owner());
		requireRoom(picture.owner(), size);
		pictures.add(picture, size);
	}

	/** How large a painting is shows only when it is paid for, so there has to be room for a large one. */
	void requireRoomToPaint(GmId gm) {
		requireRoom(gm, LARGE_PAINTING);
	}

	private void requireRoom(GmId gm, long size) {
		var used = pictures.bytes(gm);
		if (used + size > ROOM) {
			throw new InvalidInputException("There is not enough room for this picture. You have %d MB left of %d GB."
					.formatted(Math.max(0, ROOM - used) / MEGABYTE, ROOM / MEGABYTE / 1024));
		}
	}

	private void abandon(Picture picture, RuntimeException reason) {
		try {
			remove(picture);
		} catch (RuntimeException e) {
			reason.addSuppressed(e);
		}
	}

	boolean hasPlace(GmId owner, CampaignId campaign, UUID id) {
		return pictures.find(id)
				.filter(picture -> picture.owner().equals(owner) && picture.campaign().equals(campaign) && picture.person() == null)
				.isPresent();
	}

	long placesOf(CampaignId campaign) {
		return pictures.ofCampaign(campaign).stream().filter(picture -> picture.person() == null).count();
	}

	/** Counts the ones that were replaced lately too, because they are still kept. */
	long portraitsOf(CampaignId campaign) {
		return pictures.ofCampaign(campaign).stream().filter(picture -> picture.person() != null).count();
	}

	/** Keeps showing it for a while, because a running battle may still point at it. */
	void replace(UUID id) {
		pictures.markReplaced(id);
	}

	/** Those that were brought in lately are left out, because they may not have been given to anybody yet. */
	List<UUID> portraitsToCheck(Instant now) {
		return pictures.portraitsAddedBefore(now.minus(UNUSED_STAYS_FOR)).stream().map(Picture::id).toList();
	}

	public void clearReplaced(Instant now) {
		clear(pictures.replacedBefore(now.minus(REPLACED_STAYS_FOR)));
	}

	/** What was brought in lately stays, because its scene may not be stored yet. */
	public void clearUnusedPlaces(Instant now) {
		if (users.isEmpty()) {
			return;
		}
		var places = pictures.placesAddedBefore(now.minus(UNUSED_STAYS_FOR));
		var ids = places.stream().map(Picture::id).toList();
		var used = users.stream().flatMap(user -> user.inUse(ids).stream()).collect(Collectors.toSet());
		clear(places.stream().filter(picture -> !used.contains(picture.id())).toList());
	}

	/** Files that could not be deleted when their pictures went, and those that may have arrived afterwards. */
	public void clearDiscarded(Instant now) {
		pictures.discarded().forEach(id -> deleteFile(id, now));
	}

	void clearReplaced(CampaignId campaign, UUID person) {
		remove(pictures.replacedOf(campaign, person));
	}

	public void clear(GmId owner) {
		clear(pictures.ofOwner(owner));
	}

	public void clear(CampaignId campaign) {
		clear(pictures.ofCampaign(campaign));
	}

	public void clear(CampaignId campaign, UUID person) {
		clear(pictures.ofPerson(campaign, person));
	}

	/** For what nobody waits for. Only a few at once ask the storage, so that it still answers whoever looks at a picture. */
	private void clear(List<Picture> gone) {
		var ids = discard(gone);
		clearing.acquireUninterruptibly();
		try {
			deleteFiles(ids);
		} finally {
			clearing.release();
		}
	}

	void remove(Picture picture) {
		remove(List.of(picture));
	}

	private void remove(List<Picture> gone) {
		deleteFiles(discard(gone));
	}

	private List<UUID> discard(List<Picture> gone) {
		return pictures.discard(gone.stream().map(Picture::id).toList());
	}

	/** Stops at the first that fails and leaves the rest to the regular clean-up, because a storage that is away takes its time for each. */
	private void deleteFiles(List<UUID> ids) {
		for (var id : ids) {
			if (!deleteFile(id, Instant.now())) {
				return;
			}
		}
	}

	private boolean deleteFile(UUID id, Instant now) {
		try {
			files.delete(id);
			pictures.forget(id, now);
			return true;
		} catch (RuntimeException e) {
			log.warn("The file of a picture nobody has any more stays in the storage for now", e);
			return false;
		}
	}
}
