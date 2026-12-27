package ch.gdevxy.gemumasuta.bookshelf.adapter.out.pdf;

import ch.gdevxy.gemumasuta.bookshelf.domain.BookReader.GaveUpException;
import java.io.BufferedReader;
import java.io.File;
import java.io.IOException;
import java.io.InputStreamReader;
import java.io.UncheckedIOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.time.Duration;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import java.util.Optional;
import java.util.concurrent.ArrayBlockingQueue;
import java.util.concurrent.BlockingQueue;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicBoolean;
import lombok.extern.slf4j.Slf4j;
import tools.jackson.core.JacksonException;
import tools.jackson.databind.json.JsonMapper;

/** A process that does one task. It knows no secrets, and is stopped when it keeps somebody waiting. */
@Slf4j
final class Helper implements AutoCloseable {

	private static final String LAUNCHER = "org.springframework.boot.loader.launch.PropertiesLauncher";
	private static final int PAGES_AHEAD = 4;
	private static final Duration ENDING_TAKES = Duration.ofSeconds(5);

	private final Process process;
	private final ReaderSettings settings;
	private final JsonMapper json;
	private final BlockingQueue<Optional<String>> answers = new ArrayBlockingQueue<>(PAGES_AHEAD);
	private final Thread listener;
	private final Path scraps;
	private final Runnable whenEnded;
	private final AtomicBoolean isClosed = new AtomicBoolean();

	/** @param whenEnded is told when the process is gone, with its memory */
	Helper(Task task, ReaderSettings settings, JsonMapper json, Runnable whenEnded) {
		this.settings = settings;
		this.json = json;
		this.whenEnded = whenEnded;
		try {
			scraps = Files.createTempDirectory(Path.of(task.file()).getParent(), "scraps");
			var builder = new ProcessBuilder(command(settings.memory(), scraps)).redirectError(ProcessBuilder.Redirect.DISCARD);
			builder.environment().clear();
			process = builder.start();
		} catch (IOException e) {
			throw new UncheckedIOException(e);
		}
		tell(task);
		listener = Thread.ofVirtual().name("book-reader-listener").start(this::listen);
	}

	private void tell(Task task) {
		try {
			process.outputWriter(StandardCharsets.UTF_8).append(json.writeValueAsString(task)).append('\n').flush();
		} catch (IOException _) {
			process.destroyForcibly();
			throw new GaveUpException("It ended before it knew what to do");
		}
	}

	private static List<String> command(String memory, Path scraps) {
		var classpath = System.getProperty("java.class.path");
		var command = new ArrayList<>(List.of(Path.of(System.getProperty("java.home"), "bin", "java").toString(),
				"-Xmx" + memory, "-XX:+UseSerialGC", "-XX:ActiveProcessorCount=1", "-XX:+ExitOnOutOfMemoryError", "-Xss1m", "-Djava.awt.headless=true",
				"-Djava.io.tmpdir=" + scraps, "-Dpdfbox.fontcache=" + System.getProperty("java.io.tmpdir"),
				"-Dorg.apache.commons.logging.Log=org.apache.commons.logging.impl.NoOpLog", "-cp", classpath));
		if (isPackaged(classpath)) {
			command.add("-Dloader.main=" + ReaderProcess.class.getName());
			command.add(LAUNCHER);
		} else {
			command.add(ReaderProcess.class.getName());
		}
		return command;
	}

	private static boolean isPackaged(String classpath) {
		return !classpath.contains(File.pathSeparator) && classpath.endsWith(".jar") && Files.isRegularFile(Path.of(classpath));
	}

	private void listen() {
		try (var output = new BufferedReader(new InputStreamReader(process.getInputStream(), StandardCharsets.UTF_8))) {
			for (var line = output.readLine(); line != null; line = output.readLine()) {
				answers.put(Optional.of(line));
			}
			answers.put(Optional.empty());
		} catch (IOException _) {
			answers.offer(Optional.empty());
		} catch (InterruptedException _) {
			Thread.currentThread().interrupt();
		}
	}

	<T> T answer(Class<T> type) {
		try {
			var answer = answers.poll(settings.patience().toMillis(), TimeUnit.MILLISECONDS);
			if (answer == null) {
				throw new GaveUpException("It took longer than " + settings.patience());
			}
			return json.readValue(answer.orElseThrow(() -> new GaveUpException("It ended early")), type);
		} catch (JacksonException _) {
			// Without memory, Java says goodbye where the answers are.
			throw new GaveUpException("It ended without an answer");
		} catch (InterruptedException _) {
			Thread.currentThread().interrupt();
			throw new GaveUpException("Interrupted");
		}
	}

	@Override
	public void close() {
		if (isClosed.compareAndSet(false, true)) {
			try {
				process.destroyForcibly();
				listener.interrupt();
				waitForEnd();
				clearScraps();
			} finally {
				whenEnded.run();
			}
		}
	}

	private void waitForEnd() {
		try {
			process.waitFor(ENDING_TAKES.toMillis(), TimeUnit.MILLISECONDS);
		} catch (InterruptedException _) {
			Thread.currentThread().interrupt();
		}
	}

	/** A process that is stopped leaves its temporary files behind. */
	private void clearScraps() {
		try (var files = Files.walk(scraps)) {
			for (var file : files.sorted(Comparator.reverseOrder()).toList()) {
				Files.deleteIfExists(file);
			}
		} catch (IOException | UncheckedIOException e) {
			log.warn("Temporary files of a book stay until the next start", e);
		}
	}
}
