package ch.gdevxy.gemumasuta.assistant.domain.prompt;

import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import java.util.stream.IntStream;

/**
 * Material for the writer, complete whenever there is room.
 * When there is not, it gives up the least relevant texts first, in the order of {@link Weight}, and the writer is told.
 * If even the essential is too long, its longest texts are shortened evenly, so the result always fits.
 */
final class Dossier {

	/** In the order in which texts are given up. */
	enum Weight { DETAIL_ELSEWHERE, TEXT_ELSEWHERE, WORDS_OF_THE_ABSENT, STRANGERS, PAST, PEOPLE_ELSEWHERE, ESSENTIAL }

	static final String LEFT_OUT = "(Some long texts from other scenes and people were left out here. Do not guess what they say.)\n";

	/** @param inShort what stays when the text is given up */
	private record Passage(Weight weight, String text, String inShort) {

		/** The past goes from the oldest, everything else from the longest. */
		private int priority() {
			return weight == Weight.PAST ? 0 : -text.length();
		}
	}

	private final List<Passage> passages = new ArrayList<>();

	Dossier add(String text) {
		return add(Weight.ESSENTIAL, text);
	}

	Dossier add(Weight weight, String text) {
		return add(weight, text, "");
	}

	Dossier add(Weight weight, String text, String inShort) {
		passages.add(new Passage(weight, text, inShort));
		return this;
	}

	String render(int room) {
		List<String> texts = new ArrayList<>(passages.stream().map(Passage::text).toList());
		int length = length(texts);
		if (length <= room) {
			return String.join("", texts);
		}
		int left = room - LEFT_OUT.length();
		for (int next : givenUpFirst()) {
			if (length <= left) {
				break;
			}
			length -= texts.get(next).length() - passages.get(next).inShort().length();
			texts.set(next, passages.get(next).inShort());
		}
		return LEFT_OUT + String.join("", length <= left ? texts : shortened(texts, left));
	}

	private List<Integer> givenUpFirst() {
		return IntStream.range(0, passages.size()).boxed().filter(index -> passages.get(index).weight() != Weight.ESSENTIAL)
				.sorted(Comparator.<Integer, Weight>comparing(index -> passages.get(index).weight()).thenComparing(index -> passages.get(index).priority()))
				.toList();
	}

	private static List<String> shortened(List<String> texts, int room) {
		int fits = 0;
		int tooLong = texts.stream().mapToInt(String::length).max().orElse(0);
		while (tooLong - fits > 1) {
			int longest = (fits + tooLong) / 2;
			if (length(cut(texts, longest)) <= room) {
				fits = longest;
			} else {
				tooLong = longest;
			}
		}
		return cut(texts, fits);
	}

	private static List<String> cut(List<String> texts, int longest) {
		return texts.stream().map(text -> text.length() <= longest ? text : text.substring(0, Math.max(0, longest - 1)) + "\n").toList();
	}

	private static int length(List<String> texts) {
		return texts.stream().mapToInt(String::length).sum();
	}
}
