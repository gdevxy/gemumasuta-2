package ch.gdevxy.gemumasuta.ruleset;

import java.util.List;

/**
 * What the rest of the application may know about a game without knowing its rules.
 *
 * @param checkedAgainstRulebook false until the numbers were compared with the published book
 * @param writingGuidance tone and vocabulary handed to the assistant
 * @param paintingGuidance visual direction handed to the illustrator
 */
public record GameSystem(GameKey key, String name, String setting, boolean checkedAgainstRulebook,
		List<SheetSection> sheet, TurnOrder turnOrder, Words words, String writingGuidance, String paintingGuidance) {

	public record SheetSection(String label, List<SheetField> fields) {
	}

	/** @param options allowed values, empty unless the kind is CHOICE */
	public record SheetField(String key, String label, FieldKind kind, List<String> options) {
	}

	public enum FieldKind { NUMBER, TEXT, CHOICE }

	/** INITIATIVE: highest score first. CALLED: the game master decides who goes next. */
	public enum TurnOrder { INITIATIVE, CALLED }

	/** The game's own words for the people at the table, such as "runner" or "troubleshooter". */
	public record Words(String player, String players, String gameMaster, String mission) {
	}
}
