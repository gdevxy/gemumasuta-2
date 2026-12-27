package ch.gdevxy.gemumasuta.play.domain;

import ch.gdevxy.gemumasuta.bookshelf.Bookshelf.Place;
import ch.gdevxy.gemumasuta.play.EveningView.Spoken;
import ch.gdevxy.gemumasuta.shared.Inputs;
import ch.gdevxy.gemumasuta.shared.InvalidInputException;
import java.util.List;
import java.util.Objects;
import java.util.Set;
import java.util.function.UnaryOperator;
import java.util.stream.Collectors;
import java.util.stream.Stream;

/**
 * Words for something nobody prepared.
 *
 * @param prompt what the players did, empty for a moment they had no part in
 * @param note what becomes true in the campaign if the game master keeps this
 * @param finds what is there to be taken
 */
public record Improvisation(String prompt, String read, List<Spoken> lines, String note, List<Find> finds) {

	public static final int MOST_FINDS = 8;
	private static final int MOST_LINES = 30;

	/** Checks what the game master wrote. What was stored before is not checked again. */
	public static Improvisation written(String prompt, String read, List<Spoken> lines, String note, List<Find> finds) {
		var words = new Improvisation(Inputs.text("What happened", prompt, 1_000), Inputs.text("The text to read", read, 10_000),
				written(lines), Inputs.text("The note", note, 1_000), Inputs.list("Things to be taken", finds, MOST_FINDS));
		if (words.read.isEmpty() && words.lines.isEmpty() && words.note.isEmpty() && words.finds.isEmpty()) {
			throw new InvalidInputException("There is nothing to say yet.");
		}
		return words;
	}

	private static List<Spoken> written(List<Spoken> lines) {
		if (lines == null) {
			return List.of();
		}
		if (lines.size() > MOST_LINES || lines.stream().anyMatch(Objects::isNull)) {
			throw new InvalidInputException("At most %d complete lines are possible.".formatted(MOST_LINES));
		}
		return lines.stream()
				.map(line -> new Spoken(Inputs.text("The speaker", line.who(), 300), Inputs.text("A line", line.say(), 3_000), Inputs.text("How to say it", line.how(), 1_000)))
				.toList();
	}

	/** @param known pages this game master has. A find on any other is one without a page */
	public Improvisation withPagesFrom(Set<Place> known) {
		return withFinds(find -> find.page() == null || known.contains(find.page()) ? find : find.withoutPage());
	}

	Improvisation withFinds(UnaryOperator<Find> change) {
		return new Improvisation(prompt, read, lines, note, finds.stream().map(change).toList());
	}

	/** Without a prompt nobody did anything: it was a moment, told in its own words. */
	String asItHappened() {
		var happened = note.isEmpty() || (prompt.isEmpty() && !read.isEmpty()) ? read : note;
		return Stream.of(prompt, happened)
				.filter(part -> !part.isEmpty())
				.map(Sentence::of)
				.collect(Collectors.joining(" "));
	}
}
