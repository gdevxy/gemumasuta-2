package ch.gdevxy.gemumasuta.bookshelf.domain;

import java.util.Arrays;
import java.util.List;
import java.util.Locale;
import java.util.Optional;
import java.util.Set;

/**
 * The words somebody looks for.
 *
 * @param open the last word may still be typed
 * @param loose passages that have only some of the words will do
 * @param price only the price of the thing is wanted
 */
public record Question(List<String> words, boolean open, boolean loose, boolean price) {

	private static final int LONGEST = 300;
	private static final int MOST_WORDS = 16;
	private static final int LONGEST_WORD = 60;

	/** Words of a question and not of its answer, in every language of a book. */
	private static final Set<String> ASKING = Set.of("work", "works", "mean", "means", "happen", "happens", "explain",
			"funktioniert", "funktionieren", "bedeutet", "bedeuten", "heißt", "heisst", "passiert",
			"fonctionne", "fonctionnent", "signifie", "signifient", "explique",
			"funziona", "funzionano", "significa", "spiega", "funciona", "funcionan", "funcionam", "werkt", "werken", "betekent", "gebeurt");

	/** Everyday words for what something costs. A list of prices rarely has the one that was used. */
	private static final Set<String> PRICE = Set.of("price", "prices", "cost", "costs", "worth", "much",
			"preis", "preise", "kostet", "kosten", "wert", "viel", "wieviel",
			"prix", "co\u00FBt", "co\u00FBte", "co\u00FBtent", "coute", "coutent", "combien", "vaut",
			"prezzo", "prezzi", "costa", "costano", "costo", "quanto", "precio", "precios", "cuesta", "cuestan", "coste", "cu\u00E1nto", "cuanto",
			"pre\u00E7o", "pre\u00E7os", "preco", "custa", "custam", "custo", "prijs", "prijzen", "kost", "hoeveel", "waard");

	/** The words that lists of prices have above their prices. */
	public static final List<String> ABOVE_PRICES = List.of("price", "cost", "Preis", "Kosten", "prix", "co\u00FBt", "prezzo", "costo", "precio", "coste", "pre\u00E7o", "custo", "prijs", "kosten");

	public static Question of(String text) {
		var known = text == null ? "" : text.substring(0, Math.min(text.length(), LONGEST));
		var words = Arrays.stream(known.split("[^\\p{L}\\p{N}\\p{M}'\u2019+/-]+"))
				.map(word -> word.replaceAll("^[^\\p{L}\\p{N}]+|[^\\p{L}\\p{N}]+$", ""))
				.filter(word -> !word.isEmpty()).map(word -> word.substring(0, Math.min(word.length(), LONGEST_WORD))).limit(MOST_WORDS).toList();
		boolean open = !words.isEmpty() && known.endsWith(words.getLast()) && words.getLast().length() > 1;
		var telling = words.stream().filter(word -> !ASKING.contains(word.toLowerCase(Locale.ROOT))).toList();
		return telling.isEmpty() ? new Question(words, open, false, false) : new Question(telling, open && telling.getLast().equals(words.getLast()), false, false);
	}

	/** @return the thing whose price is asked for, or nothing when no price is */
	public Optional<Question> priced() {
		var things = words.stream().filter(word -> !PRICE.contains(word.toLowerCase(Locale.ROOT))).toList();
		return things.isEmpty() || things.size() == words.size() ? Optional.empty()
				: Optional.of(new Question(things, open && things.getLast().equals(words.getLast()), false, true));
	}

	public boolean isEmpty() {
		return words.isEmpty() || words.size() == 1 && words.getFirst().length() < 2;
	}

	public Question loosely() {
		return new Question(words, open, true, price);
	}

	public Question with(List<String> others) {
		return new Question(List.copyOf(others), false, loose, price);
	}

	public String text() {
		return String.join(" ", words);
	}
}
