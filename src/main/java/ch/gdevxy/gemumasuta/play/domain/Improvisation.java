package ch.gdevxy.gemumasuta.play.domain;

import ch.gdevxy.gemumasuta.play.EveningView.Spoken;
import ch.gdevxy.gemumasuta.shared.InvalidInputException;
import java.util.List;
import java.util.Objects;
import java.util.stream.Collectors;
import java.util.stream.Stream;

/**
 * Words for something nobody prepared.
 *
 * @param prompt what the players did
 * @param note what becomes true in the campaign if the game master keeps this
 */
public record Improvisation(String prompt, String read, List<Spoken> lines, String note) {

	private static final int MOST_LINES = 30;

	public Improvisation {
		prompt = Typed.text("What happened", prompt, 1_000);
		read = Typed.text("The text to read", read, 10_000);
		note = Typed.text("The note", note, 1_000);
		lines = lines == null ? List.of() : lines;
		if (lines.size() > MOST_LINES || lines.stream().anyMatch(Objects::isNull)) {
			throw new InvalidInputException("At most %d complete lines are possible.".formatted(MOST_LINES));
		}
		lines = lines.stream()
				.map(line -> new Spoken(Typed.text("The speaker", line.who(), 300), Typed.text("A line", line.say(), 3_000), Typed.text("How to say it", line.how(), 1_000)))
				.toList();
		if (read.isEmpty() && lines.isEmpty() && note.isEmpty()) {
			throw new InvalidInputException("There is nothing to say yet.");
		}
	}

	String asItHappened() {
		return Stream.of(prompt, note.isEmpty() ? read : note)
				.filter(part -> !part.isEmpty())
				.map(Typed::sentence)
				.collect(Collectors.joining(" "));
	}
}
