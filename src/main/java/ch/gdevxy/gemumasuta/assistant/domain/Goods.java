package ch.gdevxy.gemumasuta.assistant.domain;

import ch.gdevxy.gemumasuta.shared.Language;
import java.util.Collection;
import java.util.Objects;
import java.util.stream.Collectors;

/** How books in each language call the places where they list things and their prices. */
public final class Goods {

	private Goods() {
	}

	/** @param languages of the books, null for one nobody knows */
	public static String words(Collection<Language> languages) {
		return languages.stream().map(language -> Objects.requireNonNullElse(language, Language.ENGLISH)).distinct().map(Goods::words).collect(Collectors.joining(" "));
	}

	private static String words(Language language) {
		return switch (language) {
			case ENGLISH -> "treasure loot equipment price";
			case FRENCH -> "tr\u00E9sor butin \u00E9quipement prix";
			case GERMAN -> "Schatz Beute Ausr\u00FCstung Preis";
			case ITALIAN -> "tesoro bottino equipaggiamento prezzo";
			case SPANISH -> "tesoro bot\u00EDn equipo precio";
			case PORTUGUESE -> "tesouro saque equipamento pre\u00E7o";
			case DUTCH -> "schat buit uitrusting prijs";
		};
	}
}
