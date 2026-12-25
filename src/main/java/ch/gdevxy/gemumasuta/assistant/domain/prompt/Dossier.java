package ch.gdevxy.gemumasuta.assistant.domain.prompt;

import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import java.util.stream.Collectors;

/**
 * Material for the writer, complete whenever there is room.
 * When there is not, the least relevant long texts are left out first, and the writer is told.
 * What is essential always stays, even beyond the room given.
 */
final class Dossier {

	/** In the order in which texts are given up. */
	enum Weight { DETAIL_ELSEWHERE, TEXT_ELSEWHERE, WORDS_OF_THE_ABSENT, ESSENTIAL }

	private static final String LEFT_OUT = "(Some long texts from other scenes and people were left out here. Do not guess what they say.)\n";

	private record Passage(Weight weight, String text) {
	}

	private final List<Passage> passages = new ArrayList<>();

	Dossier add(String text) {
		return add(Weight.ESSENTIAL, text);
	}

	Dossier add(Weight weight, String text) {
		passages.add(new Passage(weight, text));
		return this;
	}

	String render(int room) {
		List<Passage> kept = new ArrayList<>(passages);
		List<Passage> expendable = passages.stream().filter(passage -> passage.weight() != Weight.ESSENTIAL)
				.sorted(Comparator.comparing(Passage::weight).thenComparing(passage -> -passage.text().length())).toList();
		int length = kept.stream().mapToInt(passage -> passage.text().length()).sum();
		for (Passage next : expendable) {
			if (length <= room) {
				break;
			}
			kept.removeIf(passage -> passage == next);
			length -= next.text().length();
		}
		String text = kept.stream().map(Passage::text).collect(Collectors.joining());
		return kept.size() == passages.size() ? text : LEFT_OUT + text;
	}
}
