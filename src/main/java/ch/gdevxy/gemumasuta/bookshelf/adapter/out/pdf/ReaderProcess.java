package ch.gdevxy.gemumasuta.bookshelf.adapter.out.pdf;

import ch.gdevxy.gemumasuta.bookshelf.adapter.out.pdf.Task.Begun;
import ch.gdevxy.gemumasuta.bookshelf.adapter.out.pdf.Task.Cover;
import ch.gdevxy.gemumasuta.bookshelf.domain.layout.BookStyle;
import ch.gdevxy.gemumasuta.bookshelf.domain.layout.Composer;
import ch.gdevxy.gemumasuta.bookshelf.domain.layout.Heading;
import ch.gdevxy.gemumasuta.bookshelf.domain.layout.PageText;
import java.io.BufferedReader;
import java.io.IOException;
import java.io.InputStreamReader;
import java.io.PrintStream;
import java.nio.charset.StandardCharsets;
import java.nio.file.Path;
import java.util.List;
import tools.jackson.databind.json.JsonMapper;

/**
 * The program that opens a file, in a process of its own: a file can be made to fill all memory or to never end, and only a process can be stopped for sure.
 * It ends when nobody listens any more.
 */
final class ReaderProcess {

	private static final int PAGES_WITH_ONE_OPENING = 200;

	private final PrintStream answers;
	private final JsonMapper json = JsonMapper.builder().build();

	private ReaderProcess(PrintStream answers) {
		this.answers = answers;
	}

	public static void main(String[] arguments) throws IOException {
		var answers = new PrintStream(System.out, false, StandardCharsets.UTF_8);
		System.setOut(System.err);
		var questions = new BufferedReader(new InputStreamReader(System.in, StandardCharsets.UTF_8));
		var process = new ReaderProcess(answers);
		var task = process.json.readValue(questions.readLine(), Task.class);
		var listener = Thread.ofPlatform().start(() -> stopWithoutListener(questions));
		try {
			process.answer(task);
			waitUntilHeard(listener);
		} catch (IOException | RuntimeException | StackOverflowError e) {
			System.err.println(e);
			Runtime.getRuntime().halt(1);
		}
	}

	/** An answer can be lost when the process that gave it ends before it is read. */
	private static void waitUntilHeard(Thread listener) {
		try {
			listener.join();
		} catch (InterruptedException _) {
			Thread.currentThread().interrupt();
		}
	}

	private static void stopWithoutListener(BufferedReader questions) {
		try {
			questions.read();
		} catch (IOException _) {
			// The same as an end.
		}
		Runtime.getRuntime().halt(1);
	}

	private void answer(Task task) throws IOException {
		var file = Path.of(task.file());
		switch (task.what()) {
			case INSPECT -> say(OpenPdf.inspect(file));
			case COVER -> say(cover(file));
			case READ -> read(file, task);
		}
	}

	private static Cover cover(Path file) {
		try {
			return new Cover(OpenPdf.cover(file).orElse(null), "Nothing can be seen on it");
		} catch (IOException | RuntimeException e) {
			return new Cover(null, e.toString());
		}
	}

	private void read(Path file, Task task) throws IOException {
		Composer composer;
		int pages;
		try (var pdf = OpenPdf.open(file)) {
			pages = pdf.pages();
			var samples = pdf.samples();
			say(new Begun(BookStyle.language(samples).orElse(null)));
			composer = new Composer(BookStyle.of(samples), task.creatures(), task.path());
		}
		var path = task.path();
		for (int from = task.firstPage(); from <= pages; from += PAGES_WITH_ONE_OPENING) {
			try (var pdf = OpenPdf.open(file)) {
				for (int page = from; page <= pages && page < from + PAGES_WITH_ONE_OPENING; page++) {
					var text = read(pdf, page, composer, path);
					say(text);
					path = text.path();
				}
			}
		}
	}

	private static PageText read(OpenPdf pdf, int page, Composer composer, List<Heading> path) {
		try {
			return pdf.read(page, composer);
		} catch (IOException | RuntimeException | StackOverflowError e) {
			System.err.println("Page " + page + ": " + e);
			return PageText.unreadable(page, path);
		}
	}

	private void say(Object answer) {
		answers.print(json.writeValueAsString(answer));
		answers.print('\n');
		answers.flush();
		if (answers.checkError()) {
			Runtime.getRuntime().halt(1);
		}
	}
}
