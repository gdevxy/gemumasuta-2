package ch.gdevxy.gemumasuta.shared;

import java.util.Arrays;
import java.util.Comparator;
import java.util.EnumMap;
import java.util.HashSet;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Optional;
import java.util.Set;

/** Recognises the language of a text by the small words that every text is full of. */
public final class LanguageGuess {

	private static final int FEWEST = 20;
	private static final Map<Language, Set<String>> SMALL_WORDS = new EnumMap<>(Map.of(
			Language.ENGLISH, words("the of and to is that with for you are this from have it be or by an as on can"),
			Language.FRENCH, words("le la les des et est une dans pour qui sur pas avec vous il sont du au ce par plus ne"),
			Language.GERMAN, words("der die das und ist nicht ein eine mit den von zu auf für sich dem im sie werden oder als"),
			Language.ITALIAN, words("il di che è la un una per con non sono del della gli le nel si dei alla può ogni"),
			Language.SPANISH, words("el los las que y es una por con para no del se su al como más puede cuando un en"),
			Language.PORTUGUESE, words("o os as que e é uma por com para não do da se um em no na mais ou dos pode"),
			Language.DUTCH, words("de het een en van is dat met voor niet op zijn je of aan ook door als bij naar wordt")));

	private LanguageGuess() {
	}

	private static Set<String> words(String words) {
		return new HashSet<>(Arrays.asList(words.split(" ")));
	}

	/** @return nothing when the text is too short or in none of the languages known here */
	public static Optional<Language> of(List<String> text) {
		var words = text.stream().map(word -> word.toLowerCase(Locale.ROOT)).toList();
		record Count(Language language, long found) {
		}
		return SMALL_WORDS.entrySet().stream()
				.map(entry -> new Count(entry.getKey(), words.stream().filter(entry.getValue()::contains).count()))
				.max(Comparator.comparingLong(Count::found))
				.filter(best -> best.found() >= FEWEST && 10 * best.found() >= words.size())
				.map(Count::language);
	}
}
