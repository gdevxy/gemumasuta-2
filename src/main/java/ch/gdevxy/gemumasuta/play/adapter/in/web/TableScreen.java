package ch.gdevxy.gemumasuta.play.adapter.in.web;

import ch.gdevxy.gemumasuta.play.application.TableState;
import ch.gdevxy.gemumasuta.play.domain.TableView;
import java.io.IOException;
import java.time.Duration;
import java.util.concurrent.locks.Condition;
import java.util.concurrent.locks.ReentrantLock;
import org.springframework.http.MediaType;
import org.springframework.web.servlet.mvc.method.annotation.SseEmitter;
import org.springframework.web.servlet.mvc.method.annotation.SseEmitter.SseEventBuilder;

/**
 * One connection. News is only left here, and a thread of its own sends it, so a slow or dead screen delays nobody.
 * A screen that cannot keep up skips to the latest state.
 */
class TableScreen {

	private static final long NO_TIMEOUT = 0;

	private enum Phase { WATCHING, CLOSED, DISCONNECTED }

	private final SseEmitter emitter = new SseEmitter(NO_TIMEOUT);
	private final ReentrantLock lock = new ReentrantLock();
	private final Condition news = lock.newCondition();
	private final Duration heartbeat;
	private Phase phase = Phase.WATCHING;
	private TableState latest;
	private TableView sent;

	TableScreen(Duration heartbeat) {
		this.heartbeat = heartbeat;
	}

	SseEmitter start(Runnable whenGone) {
		emitter.onCompletion(this::disconnect);
		Thread.ofVirtual().name("table-screen").start(() -> {
			try {
				sendUntilGone();
			} finally {
				whenGone.run();
			}
		});
		return emitter;
	}

	void show(TableState state) {
		locked(() -> {
			if (latest == null || state.version() > latest.version()) {
				latest = state;
			}
		});
	}

	void close() {
		moveTo(Phase.CLOSED);
	}

	void disconnect() {
		moveTo(Phase.DISCONNECTED);
	}

	private void moveTo(Phase next) {
		locked(() -> {
			if (phase == Phase.WATCHING) {
				phase = next;
			}
		});
	}

	private void locked(Runnable change) {
		lock.lock();
		try {
			change.run();
			news.signalAll();
		} finally {
			lock.unlock();
		}
	}

	private void sendUntilGone() {
		try {
			for (var event = nextEvent(); event != null; event = nextEvent()) {
				emitter.send(event);
			}
			emitter.complete();
		} catch (IOException | IllegalStateException gone) {
			disconnect();
		} catch (InterruptedException e) {
			Thread.currentThread().interrupt();
		}
	}

	/** @return null when nothing will follow */
	private SseEventBuilder nextEvent() throws InterruptedException {
		lock.lock();
		try {
			var patience = heartbeat.toNanos();
			while (phase == Phase.WATCHING && nothingNew()) {
				if (patience <= 0) {
					return SseEmitter.event().comment("still here");
				}
				patience = news.awaitNanos(patience);
			}
			return switch (phase) {
				case WATCHING -> table();
				case CLOSED -> goodbye();
				case DISCONNECTED -> null;
			};
		} finally {
			lock.unlock();
		}
	}

	private boolean nothingNew() {
		return latest == null || latest.view().equals(sent);
	}

	private SseEventBuilder table() {
		sent = latest.view();
		return SseEmitter.event().name("table").data(sent, MediaType.APPLICATION_JSON);
	}

	/** Browsers ignore an event without data. */
	private SseEventBuilder goodbye() {
		phase = Phase.DISCONNECTED;
		return SseEmitter.event().name("closed").data("{}");
	}
}
