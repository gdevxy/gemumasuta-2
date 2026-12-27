package ch.gdevxy.gemumasuta.assistant.domain;

import java.util.HashMap;
import java.util.HashSet;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.regex.Pattern;

/** The numbers and dice in a text, in one form however they were written: "2W6" and "2d6", "1,000" and "1.000", "three" and "3". */
public final class Figures {

	private static final Pattern DICE = Pattern.compile("(?<![\\p{L}\\d])(\\d*)\\s?[dw]\\s?(\\d+|%)(?![\\p{L}\\d])");
	private static final Pattern FRACTION = Pattern.compile("\\d+/\\d+");
	private static final Pattern NUMBER = Pattern.compile("(?<![\\p{L}\\d.,])([-\u2212](?=\\d))?\\d+(?:[.,'\u2019\u00A0\u202F]\\d+)*|\\d+(?:[.,'\u2019\u00A0\u202F]\\d+)*");
	private static final Pattern THOUSANDS = Pattern.compile("\\d{1,3}(?:[.,'\u2019\u00A0\u202F]\\d{3})+");
	private static final Pattern WORD = Pattern.compile("\\p{L}+");
	private static final Map<String, String> SIGNS = Map.of("\u00BD", " 1/2 ", "\u00BC", " 1/4 ", "\u00BE", " 3/4 ");

	private static final Map<String, String> WORDS = words(Map.ofEntries(
			Map.entry("2", "two deux zwei dos dois duas twee"),
			Map.entry("3", "three trois drei tre tres tr\u00EAs drie"),
			Map.entry("4", "four quatre vier quattro cuatro quatro"),
			Map.entry("5", "five cinq f\u00FCnf cinque cinco vijf"),
			Map.entry("6", "six sechs seis zes"),
			Map.entry("7", "seven sept sieben sette siete sete zeven"),
			Map.entry("8", "eight huit acht otto ocho oito"),
			Map.entry("9", "nine neun nove nueve negen"),
			Map.entry("10", "ten dix zehn dieci diez dez tien"),
			Map.entry("11", "eleven onze undici"),
			Map.entry("12", "twelve douze zw\u00F6lf dodici doce doze twaalf"),
			Map.entry("20", "twenty vingt zwanzig venti veinte vinte twintig"),
			Map.entry("100", "hundred hundert cento cien honderd")));

	/** They mean something else in another language, so they can support a number but never have to be supported. */
	private static final Map<String, String> UNSURE = words(Map.of(
			"1", "a an one un une ein eine einen einem einer uno una um uma een",
			"2", "due", "6", "sei", "9", "neuf", "11", "elf once", "100", "cent cem"));

	private Figures() {
	}

	private static Map<String, String> words(Map<String, String> byNumber) {
		var numbers = new HashMap<String, String>();
		byNumber.forEach((number, words) -> Set.of(words.split(" ")).forEach(word -> numbers.put(word, number)));
		return Map.copyOf(numbers);
	}

	/** What a text claims. */
	public static Set<String> in(String text) {
		return read(text, false);
	}

	/** What a text can support. More than it claims, because "-2" also supports "a penalty of 2". */
	static Set<String> supportedBy(String text) {
		return read(text, true);
	}

	private static Set<String> read(String text, boolean generous) {
		var figures = new HashSet<String>();
		var left = text.toLowerCase(Locale.ROOT);
		for (var sign : SIGNS.entrySet()) {
			left = left.replace(sign.getKey(), sign.getValue());
		}
		left = DICE.matcher(left).replaceAll(dice -> {
			figures.add((dice.group(1).isEmpty() ? "1" : dice.group(1)) + "d" + (dice.group(2).equals("%") ? "100" : dice.group(2)));
			return " ";
		});
		left = FRACTION.matcher(left).replaceAll(fraction -> {
			figures.add(fraction.group());
			return generous ? fraction.group().replace("/", " / ") : " ";
		});
		NUMBER.matcher(left).results().forEach(number -> {
			var plain = plain(number.group().replace('\u2212', '-'));
			figures.add(plain);
			if (generous && plain.startsWith("-")) {
				figures.add(plain.substring(1));
			}
		});
		WORD.matcher(left).results().forEach(word -> {
			var number = generous ? WORDS.getOrDefault(word.group(), UNSURE.get(word.group())) : WORDS.get(word.group());
			if (number != null) {
				figures.add(number);
			}
		});
		return figures;
	}

	private static String plain(String number) {
		boolean below = number.startsWith("-");
		var digits = below ? number.substring(1) : number;
		var plain = THOUSANDS.matcher(digits).matches() ? digits.replaceAll("\\D", "") : digits.replace(',', '.');
		return below ? "-" + plain : plain;
	}
}
