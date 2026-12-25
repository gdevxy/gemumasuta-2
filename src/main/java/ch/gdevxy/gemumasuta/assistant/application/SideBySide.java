package ch.gdevxy.gemumasuta.assistant.application;

import ch.gdevxy.gemumasuta.assistant.domain.WriterUnavailableException;
import java.util.List;
import java.util.concurrent.Callable;
import java.util.concurrent.CompletionService;
import java.util.concurrent.ExecutionException;
import java.util.concurrent.ExecutorCompletionService;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import org.springframework.stereotype.Component;

/** Runs the parts of one piece of work at the same time, a few at once. When one fails, the others are cancelled, and have ended before this returns. */
@Component
class SideBySide {

	private final int most;

	SideBySide(AssistantSettings settings) {
		this.most = settings.parallelCalls();
	}

	<T> List<T> run(List<Callable<T>> parts) {
		ExecutorService threads = Executors.newFixedThreadPool(most, Thread.ofVirtual().factory());
		try {
			CompletionService<T> finished = new ExecutorCompletionService<>(threads);
			List<Future<T>> results = parts.stream().map(finished::submit).toList();
			for (int i = 0; i < parts.size(); i++) {
				finished.take().get();
			}
			return results.stream().map(Future::resultNow).toList();
		} catch (ExecutionException e) {
			throw e.getCause() instanceof RuntimeException cause ? cause : new IllegalStateException(e.getCause());
		} catch (InterruptedException e) {
			Thread.currentThread().interrupt();
			throw WriterUnavailableException.interrupted(e);
		} finally {
			threads.shutdownNow();
			threads.close();
		}
	}
}
