package ch.gdevxy.gemumasuta.bookshelf.adapter.in.events;

import ch.gdevxy.gemumasuta.bookshelf.application.Arrivals;
import ch.gdevxy.gemumasuta.bookshelf.application.Shelf;
import ch.gdevxy.gemumasuta.shared.AccountRemoved;
import lombok.RequiredArgsConstructor;
import org.springframework.modulith.events.ApplicationModuleListener;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Propagation;

@Component
@RequiredArgsConstructor
class ShelfCleanUp {

	private final Arrivals arrivals;
	private final Shelf shelf;

	/**
	 * Uploads first, because one that is just being finished becomes a book.
	 * Every book has a transaction of its own: its file may only go from the storage once it is certain that nobody has it.
	 */
	@ApplicationModuleListener(propagation = Propagation.NOT_SUPPORTED)
	void on(AccountRemoved event) {
		arrivals.cancelAll(event.gm());
		shelf.removeAll(event.gm());
	}
}
