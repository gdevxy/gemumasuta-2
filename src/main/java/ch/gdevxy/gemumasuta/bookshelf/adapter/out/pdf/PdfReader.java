package ch.gdevxy.gemumasuta.bookshelf.adapter.out.pdf;

import ch.gdevxy.gemumasuta.bookshelf.adapter.out.pdf.Task.Begun;
import ch.gdevxy.gemumasuta.bookshelf.adapter.out.pdf.Task.Cover;
import ch.gdevxy.gemumasuta.bookshelf.adapter.out.pdf.Task.What;
import ch.gdevxy.gemumasuta.bookshelf.domain.BookReader;
import ch.gdevxy.gemumasuta.bookshelf.domain.layout.Heading;
import ch.gdevxy.gemumasuta.bookshelf.domain.layout.PageText;
import ch.gdevxy.gemumasuta.ruleset.Rulesets;
import ch.gdevxy.gemumasuta.shared.Language;
import java.nio.file.Path;
import java.util.List;
import java.util.Optional;
import java.util.concurrent.Semaphore;
import java.util.concurrent.atomic.AtomicInteger;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Component;
import tools.jackson.databind.json.JsonMapper;

/** Opens one file at a time, because each needs memory of its own. A book that arrives goes before the one that is read. */
@Slf4j
@Component
@RequiredArgsConstructor
class PdfReader implements BookReader {

	private final ReaderSettings settings;
	private final Rulesets rulesets;
	private final JsonMapper json;
	private final Semaphore room = new Semaphore(1, true);
	private final AtomicInteger arriving = new AtomicInteger();

	@Override
	public Inspection inspect(Path book) {
		arriving.incrementAndGet();
		try (var helper = helper(What.INSPECT, book, 1, List.of())) {
			return helper.answer(Inspection.class);
		} catch (GaveUpException _) {
			return Inspection.UNREADABLE;
		} finally {
			arriving.decrementAndGet();
		}
	}

	@Override
	public Optional<byte[]> cover(Path book) {
		try (var helper = helper(What.COVER, book, 1, List.of())) {
			var cover = helper.answer(Cover.class);
			if (cover.jpeg() == null) {
				log.info("A book stays without a cover: {}", cover.trouble());
			}
			return Optional.ofNullable(cover.jpeg());
		} catch (GaveUpException e) {
			log.info("A book stays without a cover: {}", e.getMessage());
			return Optional.empty();
		}
	}

	@Override
	public Reading read(Path book, int firstPage, List<Heading> path) {
		var helper = helper(What.READ, book, firstPage, path);
		try {
			return new Pages(helper, helper.answer(Begun.class).language(), arriving);
		} catch (GaveUpException e) {
			helper.close();
			throw e;
		}
	}

	private Helper helper(What what, Path book, int firstPage, List<Heading> path) {
		var task = new Task(what, book.toAbsolutePath().toString(), firstPage, path, rulesets.creatureSigns());
		room.acquireUninterruptibly();
		try {
			return new Helper(task, settings, json, room::release);
		} catch (RuntimeException e) {
			room.release();
			throw e;
		}
	}

	private record Pages(Helper helper, Language spoken, AtomicInteger arriving) implements Reading {

		@Override
		public Optional<Language> language() {
			return Optional.ofNullable(spoken);
		}

		@Override
		public PageText next() {
			return helper.answer(PageText.class);
		}

		@Override
		public boolean isInTheWay() {
			return arriving.get() > 0;
		}

		@Override
		public void close() {
			helper.close();
		}
	}
}
