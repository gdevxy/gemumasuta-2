package ch.gdevxy.gemumasuta.bookshelf.adapter.in.events;

import ch.gdevxy.gemumasuta.bookshelf.application.Arrivals;
import ch.gdevxy.gemumasuta.bookshelf.application.Shelf;
import ch.gdevxy.gemumasuta.shared.AccountRemoved;
import lombok.RequiredArgsConstructor;
import org.springframework.scheduling.annotation.Async;
import org.springframework.stereotype.Component;
import org.springframework.transaction.event.TransactionalEventListener;

@Component
@RequiredArgsConstructor
class ShelfCleanUp {

	private final Arrivals arrivals;
	private final Shelf shelf;

	/**
	 * Uploads first, because one that is just being finished becomes a book.
	 * Every book has a transaction of its own: its file may only go from the storage once it is certain that nobody has it.
	 * No {@code @ApplicationModuleListener}, because its {@code @Transactional} would hold a connection while files are deleted, even with NOT_SUPPORTED.
	 */
	@Async
	@TransactionalEventListener
	void on(AccountRemoved event) {
		arrivals.cancelAll(event.gm());
		shelf.removeAll(event.gm());
	}
}
