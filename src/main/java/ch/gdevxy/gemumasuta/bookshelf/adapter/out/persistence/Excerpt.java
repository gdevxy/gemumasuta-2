package ch.gdevxy.gemumasuta.bookshelf.adapter.out.persistence;

import ch.gdevxy.gemumasuta.bookshelf.domain.BookText.Piece;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.regex.Pattern;
import java.util.stream.Collectors;
import java.util.stream.IntStream;
import java.util.stream.Stream;

/** The part of a text that shows best why it was found. It begins at a sentence, or at a row of a table. */
final class Excerpt {

	static final char HIT_BEGINS = '\uE000';
	static final char HIT_ENDS = '\uE001';

	private static final int MOST_WORDS = 36;
	private static final int WORDS_BEFORE = 8;
	private static final Pattern LETTERS_OR_DIGITS = Pattern.compile("[\\p{Ll}\\p{N}" + HIT_BEGINS + "]");
	private static final Pattern SENTENCE_ENDS = Pattern.compile("[.!?:\u2026][\"\u201D\u2019\u00BB)\\]" + HIT_ENDS + "]*");
	private static final Pattern SENTENCE_BEGINS = Pattern.compile("[" + HIT_BEGINS + "\"\u201C\u201E\u00AB(\u00BF\u00A1]*[\\p{Lu}\\p{N}].*");

	private Excerpt() {
	}

	private record Word(String text, boolean begins) {

		boolean isHit() {
			return text.indexOf(HIT_BEGINS) >= 0;
		}

		String plain() {
			return text.replaceAll("[^\\p{L}\\p{N}]", "").toLowerCase(Locale.ROOT);
		}
	}

	/** @param marked a text with signs around every hit */
	static List<Piece> of(String marked) {
		var words = marked.lines().filter(line -> !isBareHead(line)).flatMap(Excerpt::words).toList();
		int start = words.size() <= MOST_WORDS ? 0 : start(words);
		return pieces(words.subList(start, Math.min(words.size(), start + MOST_WORDS)).stream().map(Word::text).collect(Collectors.joining(" ")));
	}

	/** Such as "MOD SAVE | MOD SAVE", which says nothing without the lines below it. */
	private static boolean isBareHead(String line) {
		return !LETTERS_OR_DIGITS.matcher(line).find();
	}

	private static Stream<Word> words(String line) {
		var words = Stream.of(line.strip().split("\\s+")).filter(word -> !word.isEmpty()).toList();
		return IntStream.range(0, words.size()).mapToObj(at -> new Word(words.get(at),
				at == 0 || endsSentence(words.get(at - 1)) && SENTENCE_BEGINS.matcher(words.get(at)).matches()));
	}

	private static boolean endsSentence(String word) {
		var end = SENTENCE_ENDS.matcher(word);
		return end.find() && end.hitEnd();
	}

	/** Where most of the different words are near, and there as close to the first of them as a sentence allows. */
	private static int start(List<Word> words) {
		int best = 0;
		long most = 0;
		for (int at = 0; at < words.size(); at++) {
			if (words.get(at).begins()) {
				long hits = words.subList(at, Math.min(words.size(), at + MOST_WORDS)).stream().filter(Word::isHit).map(Word::plain).distinct().count();
				if (hits > most) {
					best = at;
					most = hits;
				}
			}
		}
		int hit = firstHit(words, best);
		return most > 0 ? IntStream.rangeClosed(best, hit).filter(at -> words.get(at).begins()).max().orElse(best) : Math.max(0, hit - WORDS_BEFORE);
	}

	private static int firstHit(List<Word> words, int from) {
		return IntStream.range(from, words.size()).filter(at -> words.get(at).isHit()).findFirst().orElse(from);
	}

	private static List<Piece> pieces(String text) {
		var pieces = new ArrayList<Piece>();
		boolean hit = false;
		int from = 0;
		for (int at = 0; at <= text.length(); at++) {
			if (at == text.length() || text.charAt(at) == HIT_BEGINS || text.charAt(at) == HIT_ENDS) {
				if (at > from) {
					pieces.add(new Piece(text.substring(from, at), hit));
				}
				hit = at < text.length() && text.charAt(at) == HIT_BEGINS;
				from = at + 1;
			}
		}
		return pieces;
	}
}
