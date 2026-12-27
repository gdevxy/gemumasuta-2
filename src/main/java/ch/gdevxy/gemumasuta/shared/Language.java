package ch.gdevxy.gemumasuta.shared;

import com.fasterxml.jackson.annotation.JsonCreator;
import com.fasterxml.jackson.annotation.JsonValue;
import java.util.stream.Collectors;
import java.util.stream.Stream;

/** A language to play in. Wherever it is missing, nobody has chosen one. */
public enum Language {

	ENGLISH("en", "English", "English"),
	FRENCH("fr", "Français", "French"),
	GERMAN("de", "Deutsch", "German"),
	ITALIAN("it", "Italiano", "Italian"),
	SPANISH("es", "Español", "Spanish"),
	PORTUGUESE("pt", "Português", "Portuguese"),
	DUTCH("nl", "Nederlands", "Dutch");

	private final String code;
	private final String ownName;
	private final String englishName;

	Language(String code, String ownName, String englishName) {
		this.code = code;
		this.ownName = ownName;
		this.englishName = englishName;
	}

	@JsonCreator
	public static Language of(String code) {
		return Stream.of(values()).filter(language -> language.code.equals(code)).findFirst()
				.orElseThrow(() -> new InvalidInputException("There is no language \"%s\" to play in. Choose one of: %s".formatted(code, choices())));
	}

	/** Such as "en (English), fr (Français)". */
	public static String choices() {
		return Stream.of(values()).map(language -> language.code + " (" + language.ownName + ")").collect(Collectors.joining(", "));
	}

	@JsonValue
	public String code() {
		return code;
	}

	/** What its speakers call it. */
	public String ownName() {
		return ownName;
	}

	/** For instructions, which are in English. */
	public String englishName() {
		return englishName;
	}
}
