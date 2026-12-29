package ch.gdevxy.gemumasuta.ruleset.domain;

import ch.gdevxy.gemumasuta.ruleset.CombatProfile;
import ch.gdevxy.gemumasuta.ruleset.CombatProfile.DamageTrack;
import ch.gdevxy.gemumasuta.ruleset.CombatProfile.Derived;
import ch.gdevxy.gemumasuta.ruleset.CombatProfile.Initiative;
import java.util.ArrayList;
import java.util.List;
import java.util.stream.Collectors;

/** Built from the System Reference Document 5.2.1, which asks not to call the game by its trademark. */
class FifthEdition implements FightRules {

	private static final int AVERAGE_ABILITY = 10;
	private static final int AVERAGE_ARMOR = 10;
	private static final int AVERAGE_HIT_POINTS = 11;
	private static final int AVERAGE_SPEED = 30;
	private static final int D20 = 20;

	private static final List<String> SIZES = List.of("Tiny", "Small", "Medium", "Large", "Huge", "Gargantuan");
	private static final List<String> ABILITIES = List.of("strength", "dexterity", "constitution", "intelligence", "wisdom", "charisma");

	/** Everybody of one kind shares a roll for initiative, as the rules say of identical creatures. */
	@Override
	public CombatProfile combatProfile(Sheet sheet) {
		int hitPoints = sheet.number("hitPoints", AVERAGE_HIT_POINTS);
		return new CombatProfile(List.of(DamageTrack.pool("hitPoints", "Hit points", hitPoints, Math.ceilDiv(hitPoints, 2))),
				new Initiative(sheet.number("initiative", modifier(sheet, "dexterity")), 1, D20, true), numbers(sheet), space(sheet), false);
	}

	private static List<Derived> numbers(Sheet sheet) {
		var numbers = new ArrayList<Derived>();
		numbers.add(new Derived("Armor Class", String.valueOf(sheet.number("armorClass", AVERAGE_ARMOR))));
		numbers.add(new Derived("Speed", sheet.number("speed", AVERAGE_SPEED) + " ft"));
		numbers.add(new Derived("Rolls and saves", ABILITIES.stream().map(ability -> shortName(ability) + " " + Sheet.signed(modifier(sheet, ability)))
				.collect(Collectors.joining(", "))));
		sheet.text("saves").ifPresent(saves -> numbers.add(new Derived("Trained saves", saves)));
		sheet.text("resistances").ifPresent(resistances -> numbers.add(new Derived("Resists or ignores", resistances)));
		sheet.text("senses").ifPresent(senses -> numbers.add(new Derived("Senses", senses)));
		return List.copyOf(numbers);
	}

	/** Tiny ones stand alone on a square here as well, so that nobody loses sight of them. */
	private static int space(Sheet sheet) {
		return Math.max(1, SIZES.indexOf(sheet.text("size").orElse("Medium")) - 1);
	}

	private static int modifier(Sheet sheet, String ability) {
		return Math.floorDiv(sheet.number(ability, AVERAGE_ABILITY) - 10, 2);
	}

	private static String shortName(String ability) {
		return Character.toUpperCase(ability.charAt(0)) + ability.substring(1, 3);
	}
}
