package ch.gdevxy.gemumasuta.assistant.domain.repair;

import ch.gdevxy.gemumasuta.assistant.domain.Drafts.BookAnswer;
import ch.gdevxy.gemumasuta.assistant.domain.Drafts.Roll;
import ch.gdevxy.gemumasuta.assistant.domain.Drafts.Said;
import ch.gdevxy.gemumasuta.assistant.domain.Drafts.Table;
import ch.gdevxy.gemumasuta.assistant.domain.Excerpts;
import ch.gdevxy.gemumasuta.assistant.domain.Excerpts.Excerpt;
import ch.gdevxy.gemumasuta.assistant.domain.Figures;
import ch.gdevxy.gemumasuta.assistant.domain.WriterUnavailableException;
import ch.gdevxy.gemumasuta.assistant.domain.answer.Answers;
import ch.gdevxy.gemumasuta.bookshelf.PageRef;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Objects;
import java.util.Set;
import java.util.stream.Collectors;
import java.util.stream.IntStream;
import java.util.stream.Stream;

/** Holds an answer about the rules against the passages it was given. What no passage supports is left out. */
public final class BookRepair {

	private static final int LONGEST_ANSWER = 800;
	private static final int MOST_STEPS = 8;
	private static final int MOST_PARTS = 6;
	private static final int MOST_ROWS = 12;
	private static final int MOST_COLUMNS = 6;
	private static final int NEAREST = 3;

	private final Excerpts excerpts;
	private final Set<String> asked;
	private final List<PageRef> pages = new ArrayList<>();

	/** @param question its numbers may be repeated */
	public BookRepair(Excerpts excerpts, String question) {
		this.excerpts = excerpts;
		this.asked = Figures.in(question);
	}

	/** The pages of the best passages, for whoever wants to look for themselves. */
	public static List<PageRef> nearest(Excerpts excerpts) {
		return excerpts.all().stream().map(Excerpt::at).distinct().limit(NEAREST).toList();
	}

	public BookAnswer answer(Answers.BookAnswer raw) {
		if (Clean.text(raw.answer(), LONGEST_ANSWER).isBlank()) {
			return BookAnswer.nothing(nearest(excerpts));
		}
		pages.clear();
		var answer = answer(Clean.text(raw.answer(), LONGEST_ANSWER), raw.from());
		return new BookAnswer(answer, steps(raw.steps()), Clean.list(raw.rolls(), MOST_PARTS, this::roll),
				Clean.list(raw.table(), 1, this::table).stream().findFirst().orElse(null), Clean.list(raw.exceptions(), MOST_PARTS, this::said), List.copyOf(pages));
	}

	private String answer(String text, List<String> from) {
		var kept = Sentences.kept(text, sentence -> !support(sentence, from).isEmpty());
		if (kept.isBlank()) {
			throw WriterUnavailableException.unusable();
		}
		numbers(support(kept, from));
		return kept;
	}

	/** With one step missing the others would mislead, so they stand or fall together. */
	private List<Said> steps(List<Answers.Said> raw) {
		var written = Clean.list(raw, MOST_STEPS, step -> Clean.text(step.text(), Clean.SHORT).isBlank() ? null : step);
		return written.stream().anyMatch(step -> support(step.text(), step.from()).isEmpty()) ? List.of() : written.stream().map(this::said).toList();
	}

	private Said said(Answers.Said raw) {
		var text = Clean.text(raw.text(), Clean.SHORT);
		var support = support(text, raw.from());
		return text.isBlank() || support.isEmpty() ? null : new Said(text, numbers(support));
	}

	private Roll roll(Answers.Roll raw) {
		var roll = Clean.text(raw.roll(), Clean.SHORT);
		var against = Clean.text(raw.against(), Clean.SHORT);
		var support = support(roll + " " + against, raw.from());
		return roll.isBlank() || support.isEmpty() ? null : new Roll(Clean.text(raw.who(), Clean.NAME), roll, against, numbers(support));
	}

	private Table table(Answers.Table raw) {
		var head = Stream.ofNullable(raw.head()).flatMap(List::stream).limit(MOST_COLUMNS).map(cell -> Clean.text(cell, Clean.NAME)).toList();
		var named = excerpts.at(raw.from());
		var figures = figures(named);
		var rows = Clean.list(raw.rows(), MOST_ROWS, row -> cells(row, head.size())).stream()
				.filter(row -> figures.containsAll(Figures.in(String.join(" ; ", row)))).toList();
		return head.isEmpty() || rows.isEmpty() || !figures.containsAll(Figures.in(String.join(" ; ", head))) ? null : new Table(head, rows, numbers(named));
	}

	private static List<String> cells(Answers.Row row, int columns) {
		var cells = Stream.ofNullable(row.cells()).flatMap(List::stream).map(cell -> Clean.text(cell, Clean.SHORT)).toList();
		return cells.stream().allMatch(String::isBlank) ? null
				: IntStream.range(0, columns).mapToObj(column -> column < cells.size() ? cells.get(column) : "").toList();
	}

	/**
	 * The passages a claim rests on. When a number stands in none of those that were named, but all that are missing stand in another one, that one is named too.
	 *
	 * @return nothing when the claim has to go
	 */
	private List<Excerpt> support(String claim, List<String> handles) {
		var named = excerpts.at(handles);
		if (named.isEmpty()) {
			return named;
		}
		var missing = new HashSet<>(Figures.in(claim));
		missing.removeAll(asked);
		missing.removeAll(figures(named));
		if (missing.isEmpty()) {
			return named;
		}
		return excerpts.all().stream().filter(excerpt -> excerpt.figures().containsAll(missing)).findFirst()
				.map(other -> Stream.concat(named.stream(), Stream.of(other)).toList()).orElse(List.of());
	}

	private static Set<String> figures(List<Excerpt> excerpts) {
		return excerpts.stream().map(Excerpt::figures).flatMap(Set::stream).collect(Collectors.toSet());
	}

	private List<Integer> numbers(List<Excerpt> excerpts) {
		return excerpts.stream().map(Excerpt::at).filter(Objects::nonNull).distinct().map(page -> {
			if (!pages.contains(page)) {
				pages.add(page);
			}
			return pages.indexOf(page);
		}).toList();
	}
}
