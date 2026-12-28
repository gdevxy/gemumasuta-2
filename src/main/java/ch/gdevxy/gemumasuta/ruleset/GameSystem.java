package ch.gdevxy.gemumasuta.ruleset;

import java.util.List;

/**
 * What the rest of the application may know about a game without knowing its rules.
 *
 * @param checkedAgainstRulebook false until the numbers were compared with the published book
 * @param writingGuidance tone and vocabulary handed to the assistant
 * @param paintingGuidance visual direction handed to the illustrator of a person
 * @param sceneryGuidance visual direction handed to the illustrator of a place
 */
public record GameSystem(GameKey key, String name, String setting, boolean checkedAgainstRulebook,
		List<SheetSection> sheet, TurnOrder turnOrder, Words words, Battlefield battlefield, String writingGuidance, String paintingGuidance,
		String sceneryGuidance) {

	public record SheetSection(String label, List<SheetField> fields) {
	}

	/**
	 * @param options allowed values, empty unless the kind is CHOICE
	 * @param least the lowest NUMBER allowed, and {@code most} the highest. Null for every other kind
	 */
	public record SheetField(String key, String label, FieldKind kind, List<String> options, Integer least, Integer most) {
	}

	public enum FieldKind { NUMBER, TEXT, CHOICE }

	/** INITIATIVE: highest score first. CALLED: the game master decides who goes next. SIDES: the same, and the two sides take turns. */
	public enum TurnOrder { INITIATIVE, CALLED, SIDES }

	/**
	 * The game's own words, such as "runner" or "troubleshooter".
	 *
	 * @param badlyHurt how the game calls somebody who can't take much more
	 */
	public record Words(String player, String players, String gameMaster, String mission, String badlyHurt) {
	}
}
