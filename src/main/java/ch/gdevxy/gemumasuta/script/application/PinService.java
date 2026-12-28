package ch.gdevxy.gemumasuta.script.application;

import ch.gdevxy.gemumasuta.bookshelf.Bookshelf;
import ch.gdevxy.gemumasuta.bookshelf.Bookshelf.Place;
import ch.gdevxy.gemumasuta.bookshelf.PageRef;
import ch.gdevxy.gemumasuta.script.domain.Pin;
import ch.gdevxy.gemumasuta.script.domain.Pins;
import ch.gdevxy.gemumasuta.script.domain.Sessions;
import ch.gdevxy.gemumasuta.shared.GmId;
import ch.gdevxy.gemumasuta.shared.InvalidInputException;
import ch.gdevxy.gemumasuta.shared.NotFoundException;
import ch.gdevxy.gemumasuta.world.CampaignId;
import ch.gdevxy.gemumasuta.world.Worlds;
import java.util.List;
import java.util.UUID;
import java.util.function.Function;
import java.util.stream.Collectors;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** The pages of books that a story keeps at hand. */
@Service
@Transactional
@RequiredArgsConstructor
public class PinService {

	private static final int MOST = 60;

	private final Worlds worlds;
	private final Bookshelf bookshelf;
	private final Sessions sessions;
	private final Pins pins;

	public record PinnedPage(UUID id, PageRef at, String title) {
	}

	@Transactional(readOnly = true)
	public List<PinnedPage> pins(GmId gm, CampaignId campaign) {
		worlds.view(gm, campaign);
		return withTheirPages(gm, pins.of(gm, campaign));
	}

	/** Reserves the campaign first, so that a pin cannot outlive a campaign that is removed at the same time. */
	public List<PinnedPage> pin(GmId gm, CampaignId campaign, UUID book, int page, String title) {
		sessions.reserve(campaign);
		worlds.view(gm, campaign);
		if (bookshelf.find(gm, List.of(new Place(book, page))).isEmpty()) {
			throw new NotFoundException("Page");
		}
		var pin = Pin.written(gm, campaign, book, page, title);
		var pinned = pins.of(gm, campaign);
		if (pinned.size() >= MOST && pinned.stream().noneMatch(other -> other.book().equals(book) && other.page() == page)) {
			throw new InvalidInputException("This story has %d pages at hand, and that is the most. Take one away first.".formatted(MOST));
		}
		pins.put(pin);
		return pins(gm, campaign);
	}

	public List<PinnedPage> remove(GmId gm, CampaignId campaign, UUID id) {
		worlds.view(gm, campaign);
		if (!pins.remove(gm, campaign, id)) {
			throw new NotFoundException("Page");
		}
		return pins(gm, campaign);
	}

	public void forget(CampaignId campaign) {
		pins.removeAll(campaign);
	}

	public void forget(UUID book) {
		pins.removeAll(book);
	}

	public void forget(GmId gm) {
		pins.removeAll(gm);
	}

	/** Leaves out pages of a book that was just removed. */
	private List<PinnedPage> withTheirPages(GmId gm, List<Pin> pinned) {
		var pages = bookshelf.find(gm, pinned.stream().map(pin -> new Place(pin.book(), pin.page())).distinct().toList()).stream()
				.collect(Collectors.toMap(page -> new Place(page.bookId(), page.page()), Function.identity()));
		return pinned.stream().filter(pin -> pages.containsKey(new Place(pin.book(), pin.page())))
				.map(pin -> new PinnedPage(pin.id(), pages.get(new Place(pin.book(), pin.page())), pin.title())).toList();
	}
}
