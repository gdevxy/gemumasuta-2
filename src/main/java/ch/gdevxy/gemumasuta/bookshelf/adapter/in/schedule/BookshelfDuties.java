package ch.gdevxy.gemumasuta.bookshelf.adapter.in.schedule;

import ch.gdevxy.gemumasuta.bookshelf.application.Arrivals;
import ch.gdevxy.gemumasuta.bookshelf.application.BookArrived;
import ch.gdevxy.gemumasuta.bookshelf.application.ReadingRoom;
import java.time.Instant;
import java.util.concurrent.TimeUnit;
import lombok.RequiredArgsConstructor;
import org.springframework.boot.context.event.ApplicationReadyEvent;
import org.springframework.context.annotation.Configuration;
import org.springframework.context.event.EventListener;
import org.springframework.scheduling.annotation.EnableScheduling;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.transaction.event.TransactionalEventListener;

@Configuration(proxyBeanMethods = false)
@EnableScheduling
@RequiredArgsConstructor
class BookshelfDuties {

	private final ReadingRoom readingRoom;
	private final Arrivals arrivals;

	/** After the transaction. When this is lost in a crash, the next start finds the book. */
	@TransactionalEventListener
	void on(BookArrived event) {
		readingRoom.wake();
	}

	/** Goes on after a restart, or after the service slept. */
	@EventListener(ApplicationReadyEvent.class)
	void goOnReading() {
		readingRoom.wake();
	}

	/** The first time at the start, so that a service which sleeps most of the day does it whenever it wakes. */
	@Scheduled(fixedDelay = 1, timeUnit = TimeUnit.HOURS)
	void cleanUp() {
		arrivals.clearOld(Instant.now());
	}
}
