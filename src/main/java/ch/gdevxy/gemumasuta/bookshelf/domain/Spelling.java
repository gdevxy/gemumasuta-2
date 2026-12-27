package ch.gdevxy.gemumasuta.bookshelf.domain;

import java.util.Collection;
import java.util.Comparator;
import java.util.Optional;

/** Which word somebody meant who made a typing error. */
public final class Spelling {

	private static final int LETTERS_FOR_ONE_ERROR = 4;

	private Spelling() {
	}

	/** @return the closest of the words, unless even that one is too different */
	public static Optional<String> closest(String typed, Collection<String> words) {
		record Guess(String word, int errors) {
		}
		return words.stream().map(word -> new Guess(word, errors(typed, word)))
				.filter(guess -> guess.errors() <= mostErrors(typed))
				.min(Comparator.comparingInt(Guess::errors)).map(Guess::word);
	}

	public static int mostErrors(String typed) {
		return Math.max(1, typed.length() / LETTERS_FOR_ONE_ERROR);
	}

	/** Letters that are missing, wrong or too many, and neighbours that changed places. */
	static int errors(String typed, String word) {
		var counts = new int[typed.length() + 1][word.length() + 1];
		for (int i = 0; i <= typed.length(); i++) {
			for (int j = 0; j <= word.length(); j++) {
				if (i == 0 || j == 0) {
					counts[i][j] = i + j;
					continue;
				}
				int wrong = typed.charAt(i - 1) == word.charAt(j - 1) ? 0 : 1;
				counts[i][j] = Math.min(counts[i - 1][j - 1] + wrong, 1 + Math.min(counts[i - 1][j], counts[i][j - 1]));
				if (i > 1 && j > 1 && typed.charAt(i - 1) == word.charAt(j - 2) && typed.charAt(i - 2) == word.charAt(j - 1)) {
					counts[i][j] = Math.min(counts[i][j], counts[i - 2][j - 2] + 1);
				}
			}
		}
		return counts[typed.length()][word.length()];
	}
}
