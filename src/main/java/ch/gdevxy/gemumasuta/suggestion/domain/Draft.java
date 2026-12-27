package ch.gdevxy.gemumasuta.suggestion.domain;

import ch.gdevxy.gemumasuta.shared.Inputs;
import ch.gdevxy.gemumasuta.shared.InvalidInputException;
import ch.gdevxy.gemumasuta.suggestion.domain.Field.Shape;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.EnumMap;
import java.util.EnumSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.stream.Collectors;
import java.util.stream.IntStream;
import java.util.stream.Stream;

/** Collects everything that is meant for one part of the story. */
final class Draft {

	private static final int LONGEST_REASON = 500;
	private static final int LONGEST_QUOTE = 80;

	private final Part now;
	private final Known known;
	private final Map<Field, Rows> rewritten = new EnumMap<>(Field.class);
	private final Set<Field> unread = EnumSet.noneOf(Field.class);
	private final List<Found> reworded = new ArrayList<>();
	private final List<Reason> reasons = new ArrayList<>();

	Draft(Part now, Known known) {
		this.now = now;
		this.known = known;
	}

	void rewrite(Wish wish) {
		if (wish.words().isEmpty()) {
			throw new InvalidInputException("Nothing is changed in %s. Give at least one part of it that becomes different".formatted(where()));
		}
		var readAs = wish.readAs() == null ? "" : wish.readAs().strip();
		if (!now.canBeReadAs(readAs)) {
			throw new InvalidInputException(("\"readAs\" of %s is missing or incomplete. Copy it exactly from the answer of %s in which you read it, "
					+ "so that nothing the game master wrote since is replaced unnoticed").formatted(where(), now.target().subject().readWith()));
		}
		wish.words().forEach((field, words) -> {
			if (now.words().get(field) == null) {
				throw new InvalidInputException("Nobody fights in %s, so there are no words of a fight to change".formatted(where()));
			}
			checkReferences(field, words);
			if (rewritten.putIfAbsent(field, field.shape() == Shape.VALUES ? merged(field, words) : words) != null) {
				throw new InvalidInputException("\"%s\" of %s is given twice. Put it into one change".formatted(field.called(), where()));
			}
			if (!now.isStillReadAs(readAs, field)) {
				unread.add(field);
			}
			because(field, null, wish.reason());
		});
	}

	void reword(Rewording rewording) {
		var wanted = rewording.now();
		if (wanted.isBlank()) {
			throw new InvalidInputException("A rewording of %s does not say which words it is about".formatted(where()));
		}
		if (wanted.equals(rewording.instead())) {
			throw new InvalidInputException("\"%s\" in %s would stay as it is. Leave this rewording out".formatted(quoted(wanted), where()));
		}
		var places = placesOf(rewording);
		if (places.isEmpty()) {
			throw new InvalidInputException("\"%s\" is not written in %s. Copy the words exactly as read_story or read_session give them, from within one text"
					.formatted(quoted(wanted), where()));
		}
		if (places.size() > 1) {
			throw new InvalidInputException("\"%s\" is written %d times in %s, in %s. Copy more of the words around it, so that only one place is meant"
					.formatted(quoted(wanted), places.size(), where(), places.stream().map(place -> place.field().called()).distinct().collect(Collectors.joining(" and "))));
		}
		var place = places.getFirst();
		if (reworded.stream().anyMatch(place::overlaps)) {
			throw new InvalidInputException("Two rewordings of %s are about the same words, around \"%s\". Make them one".formatted(where(), quoted(wanted)));
		}
		reworded.add(place);
		because(place.field(), place.row(), rewording.reason());
	}

	Revision revision() {
		var then = new EnumMap<>(rewritten);
		for (var place : reworded.stream().sorted(Comparator.comparingInt(Found::from).reversed()).toList()) {
			if (rewritten.containsKey(place.field())) {
				throw new InvalidInputException("\"%s\" of %s is written anew and reworded. Put the new words into one of the two"
						.formatted(place.field().called(), where()));
			}
			then.merge(place.field(), place.in(now.words().get(place.field())), (words, _) -> place.in(words));
		}
		return new Revision(now, now.with(then), Set.copyOf(then.keySet()), Set.copyOf(unread), List.copyOf(reasons));
	}

	private Rows merged(Field field, Rows values) {
		var all = now.words().get(field);
		for (var value : values.all()) {
			all = all.with(value.getFirst(), value.getLast().isBlank() ? Rows.NONE : new Rows(List.of(value)));
		}
		return all;
	}

	private void checkReferences(Field field, Rows words) {
		if (field.shape() != Shape.REFERENCES) {
			return;
		}
		var existing = (field == Field.SCENE_PEOPLE ? known.people() : known.secrets()).stream().map(Object::toString).toList();
		words.texts().stream().filter(id -> !existing.contains(id)).findFirst().ifPresent(id -> {
			throw new InvalidInputException(("\"%s\" in \"%s\" of %s is not the id of %s in this story. Take the ids from read_story. "
					+ "Somebody or something new comes with suggest_person or suggest_scene")
					.formatted(quoted(id), field.called(), where(), field == Field.SCENE_PEOPLE ? "anybody" : "a secret"));
		});
	}

	private void because(Field field, Integer row, String reason) {
		var tidy = Inputs.text("The reason for a change", reason, LONGEST_REASON);
		if (!tidy.isEmpty()) {
			reasons.add(new Reason(field, row, tidy));
		}
	}

	private List<Found> placesOf(Rewording rewording) {
		return now.words().entrySet().stream().filter(entry -> entry.getKey().hasSentences()).flatMap(entry -> {
			var rows = entry.getValue().all();
			return IntStream.range(0, rows.size()).boxed().flatMap(row -> IntStream.range(0, rows.get(row).size()).boxed().flatMap(cell ->
					startsOf(rewording.now(), rows.get(row).get(cell)).map(from -> new Found(entry.getKey(), row, cell, from, rewording.now(), rewording.instead()))));
		}).toList();
	}

	private static Stream<Integer> startsOf(String words, String text) {
		return Stream.iterate(text.indexOf(words), from -> from >= 0, from -> text.indexOf(words, from + 1));
	}

	private String where() {
		return now.target().inWords();
	}

	private static String quoted(String words) {
		return words.length() > LONGEST_QUOTE ? words.substring(0, LONGEST_QUOTE) + "..." : words;
	}

	/** @param row null when it is about the whole field */
	record Reason(Field field, Integer row, String words) {
	}

	private record Found(Field field, int row, int cell, int from, String now, String instead) {

		boolean overlaps(Found other) {
			return field == other.field && row == other.row && cell == other.cell && from < other.from + other.now.length() && other.from < from + now.length();
		}

		Rows in(Rows words) {
			var entry = new ArrayList<>(words.all().get(row));
			var text = entry.get(cell);
			entry.set(cell, text.substring(0, from) + (instead == null ? "" : instead) + text.substring(from + now.length()));
			return words.with(row, entry);
		}
	}
}
