package ch.gdevxy.gemumasuta.play.adapter.in.web;

import ch.gdevxy.gemumasuta.play.application.TableAudience;
import ch.gdevxy.gemumasuta.play.application.TableState;
import java.time.Duration;
import java.util.Map;
import java.util.Set;
import java.util.concurrent.ConcurrentHashMap;
import java.util.function.Consumer;
import java.util.function.Supplier;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.event.ContextClosedEvent;
import org.springframework.context.event.EventListener;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Component;
import org.springframework.web.server.ResponseStatusException;
import org.springframework.web.servlet.mvc.method.annotation.SseEmitter;

/** The open connections of every table, in memory because there is one instance (ADR 006). */
@Component
class TableScreens implements TableAudience {

	static final int MOST_SCREENS = 20;

	private final Map<String, Set<TableScreen>> screens = new ConcurrentHashMap<>();
	private final Duration heartbeat;

	TableScreens(@Value("${gemumasuta.play.table-heartbeat:15s}") Duration heartbeat) {
		this.heartbeat = heartbeat;
	}

	/** Joins before reading the current state, so that no change falls in between. */
	SseEmitter open(String code, Supplier<TableState> currentState) {
		var screen = new TableScreen(heartbeat);
		join(code, screen);
		try {
			screen.show(currentState.get());
		} catch (RuntimeException e) {
			leave(code, screen);
			throw e;
		}
		return screen.start(() -> leave(code, screen));
	}

	@Override
	public void show(String code, TableState state) {
		tell(code, screen -> screen.show(state));
	}

	@Override
	public void close(String code) {
		tell(code, TableScreen::close);
	}

	/** Open streams would hold up the shutdown. The table page connects again by itself. */
	@EventListener(ContextClosedEvent.class)
	void disconnectAll() {
		screens.values().forEach(watching -> watching.forEach(TableScreen::disconnect));
	}

	int watching(String code) {
		return screens.getOrDefault(code, Set.of()).size();
	}

	private void tell(String code, Consumer<TableScreen> news) {
		screens.getOrDefault(code, Set.of()).forEach(news);
	}

	private void join(String code, TableScreen screen) {
		screens.compute(code, (_, others) -> {
			var watching = others == null ? ConcurrentHashMap.<TableScreen>newKeySet() : others;
			if (watching.size() >= MOST_SCREENS) {
				throw new ResponseStatusException(HttpStatus.TOO_MANY_REQUESTS, "Too many screens are watching this table.");
			}
			watching.add(screen);
			return watching;
		});
	}

	private void leave(String code, TableScreen screen) {
		screens.computeIfPresent(code, (_, watching) -> {
			watching.remove(screen);
			return watching.isEmpty() ? null : watching;
		});
	}
}
