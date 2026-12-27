package ch.gdevxy.gemumasuta.suggestion.domain;

import ch.gdevxy.gemumasuta.shared.InvalidInputException;
import ch.gdevxy.gemumasuta.suggestion.domain.Draft.Reason;
import ch.gdevxy.gemumasuta.suggestion.domain.Field.Shape;
import java.util.List;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;
import java.util.stream.IntStream;
import java.util.stream.Stream;

/**
 * One part of the story as it is and as it would become.
 *
 * @param fields what the assistant wants to change of it
 * @param unread those the game master changed after the assistant read them
 */
public record Revision(Part now, Part then, Set<Field> fields, Set<Field> unread, List<Reason> reasons) {

	/**
	 * As small as they can be, so that the game master can leave out one paragraph and keep the next.
	 *
	 * @param tidy the part as it would be kept
	 */
	public List<Change> changesTo(Part tidy) {
		return fields.stream().sorted().flatMap(field -> changes(field, now.words().get(field), tidy.words().get(field))).toList();
	}

	private Stream<Change> changes(Field field, Rows before, Rows after) {
		if (field.same(before, after)) {
			throw new InvalidInputException("\"%s\" of %s would stay as it is. Leave it out".formatted(field.called(), now.target().inWords()));
		}
		if (field.shape() == Shape.VALUES) {
			return Stream.concat(before.all().stream(), after.all().stream()).map(List::getFirst).distinct()
					.filter(key -> !before.under(key).equals(after.under(key)))
					.map(key -> change(field, null, before.under(key), after.under(key)));
		}
		if (field.shape() == Shape.LIST && entriesStayInPlace(before, after)) {
			return IntStream.range(0, before.size()).filter(row -> !before.only(row).equals(after.only(row)))
					.mapToObj(row -> change(field, row, before.only(row), after.only(row)));
		}
		return Stream.of(change(field, null, before, after));
	}

	private static boolean entriesStayInPlace(Rows before, Rows after) {
		return before.size() == after.size() && IntStream.range(0, before.size())
				.allMatch(row -> before.only(row).equals(after.only(row)) || !before.all().contains(after.all().get(row)));
	}

	private Change change(Field field, Integer row, Rows before, Rows after) {
		var entry = row == null ? null : Entry.of(row, now.words().get(field));
		return new Change(UUID.randomUUID(), now.target(), field, entry, before, after, unread.contains(field), reason(field, row));
	}

	private String reason(Field field, Integer row) {
		return reasons.stream().filter(reason -> reason.field() == field && (row == null || reason.row() == null || reason.row().equals(row)))
				.map(Reason::words).distinct().collect(Collectors.joining("\n"));
	}
}
