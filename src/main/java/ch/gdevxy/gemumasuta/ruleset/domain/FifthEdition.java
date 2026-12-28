package ch.gdevxy.gemumasuta.ruleset.domain;

import static ch.gdevxy.gemumasuta.ruleset.domain.SheetFields.choice;
import static ch.gdevxy.gemumasuta.ruleset.domain.SheetFields.number;
import static ch.gdevxy.gemumasuta.ruleset.domain.SheetFields.text;

import ch.gdevxy.gemumasuta.ruleset.Battlefield;
import ch.gdevxy.gemumasuta.ruleset.Battlefield.AreaKind;
import ch.gdevxy.gemumasuta.ruleset.Battlefield.AreaShape;
import ch.gdevxy.gemumasuta.ruleset.Battlefield.Measure;
import ch.gdevxy.gemumasuta.ruleset.CombatProfile;
import ch.gdevxy.gemumasuta.ruleset.CombatProfile.DamageTrack;
import ch.gdevxy.gemumasuta.ruleset.CombatProfile.Derived;
import ch.gdevxy.gemumasuta.ruleset.CombatProfile.Initiative;
import ch.gdevxy.gemumasuta.ruleset.CreatureSigns;
import ch.gdevxy.gemumasuta.ruleset.GameKey;
import ch.gdevxy.gemumasuta.ruleset.GameSystem;
import ch.gdevxy.gemumasuta.ruleset.GameSystem.SheetField;
import ch.gdevxy.gemumasuta.ruleset.GameSystem.SheetSection;
import ch.gdevxy.gemumasuta.ruleset.GameSystem.TurnOrder;
import ch.gdevxy.gemumasuta.ruleset.GameSystem.Words;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.stream.Collectors;
import java.util.stream.IntStream;
import java.util.stream.Stream;

/** Built from the System Reference Document 5.2.1, which asks not to call the game by its trademark. */
public class FifthEdition implements GameRules {

	private static final int AVERAGE_ABILITY = 10;
	private static final int AVERAGE_ARMOR = 10;
	private static final int AVERAGE_HIT_POINTS = 11;
	private static final int AVERAGE_SPEED = 30;
	private static final int D20 = 20;

	private static final List<String> SIZES = List.of("Tiny", "Small", "Medium", "Large", "Huge", "Gargantuan");
	private static final List<String> ABILITIES = List.of("strength", "dexterity", "constitution", "intelligence", "wisdom", "charisma");
	private static final List<String> CONDITIONS = List.of("Blinded", "Charmed", "Concentrating", "Deafened", "Exhaustion", "Frightened", "Grappled",
			"Incapacitated", "Invisible", "Paralyzed", "Petrified", "Poisoned", "Prone", "Restrained", "Stunned", "Unconscious");

	private static final List<AreaKind> AREAS = List.of(
			new AreaKind("Sphere", AreaShape.CIRCLE, 4),
			new AreaKind("Cone", AreaShape.CONE, 3),
			new AreaKind("Cube", AreaShape.SQUARE, 3),
			new AreaKind("Line", AreaShape.LINE, 12),
			new AreaKind("Emanation", AreaShape.AROUND, 3));

	private static final String WRITING_GUIDANCE = """
			A wide old world of muddy roads, small gods and ruins that somebody once called home. \
			Magic is real, and it is work: it has a price, a smell and a neighbour who complains about it. \
			Wonder and supper stand side by side.

			Write for the ear. \
			Short sentences, one clear picture each, with a longer one now and then to let the voice breathe. \
			Start with weather, a sound or somebody at work, never with the history of the realm. \
			Pick the odd concrete detail: a knight's darned socks, a goblin who counts on somebody else's fingers. \
			Let common folk be funny because they are practical. \
			Monsters want something, too, and it makes sense to them.

			Use the setting's words lightly: tavern, warden, spell, hold, the old road. \
			Invent your own places, gods and creatures' names, and never use a published world's. \
			One made-up name in a sentence is plenty, and it can be said aloud at the first try.

			Avoid thee and thou, prophecies, chosen ones, dark lords without a reason, stacked adjectives and speeches that explain the world. \
			Danger is close and physical: cold water, a loose stair, breath on the neck. \
			Never say what the adventurers do, think or feel.""";

	private static final String PAINTING_GUIDANCE = """
			A painted portrait in oils, head and shoulders, seen at eye level by somebody sitting by the same fire. \
			Warm light from low on one side, a candle, a hearth or a late sun, against cool green or blue shadow. \
			Loose, visible brushwork in the background and careful detail in the eyes, mouth and hands.

			A real, particular face: weather, scars, freckles, uneven features, any age and any build. \
			The person is caught in the middle of a thought, not posing. \
			Clothes are wool, leather and linen that somebody mended: a frayed hood, a pin from a grandmother, dented mail. \
			Magic is a small wrong thing in the light, never fireworks.

			Elves, dwarves, orcs, goblins and halflings are people first, with believable anatomy. \
			A beast or a monster is painted as the living animal it is, wet, scarred and breathing, in the same light.

			Avoid glossy skin, plastic or wooden textures, pin-up poses, raised weapons, symmetrical studio light, \
			lettering, logos, frames and any resemblance to existing characters, creatures or actors.""";

	private static final String SCENERY_GUIDANCE = """
			A painting in oils of a wide old world where wonder and supper stand side by side. \
			Warm light from low on one side, a hearth, a lantern or a late sun, against cool green or blue shadow. \
			Loose, visible brushwork in the distance and careful detail where the eye rests.

			Places are built by hand from stone, timber and thatch, and have been lived in: a worn step, a mended roof, washing on a line, moss on a wall. \
			Nature is larger than people. Ruins once were somebody's home. \
			Magic is a small wrong thing in the light, never fireworks.

			Avoid glossy surfaces, castles without a purpose, floating rocks and glowing runes.""";

	private static final CreatureSigns CREATURES = new CreatureSigns(List.of(
			"(?i)\\b(tiny|small|medium|large|huge|gargantuan|winzige?r?|kleine?r?|mittelgroße?r?|große?r?|riesige?r?|gigantische?r?|très petite?|petite?|moyenne?|grande?|énorme|gigantesque)\\b[^\\n.]{3,80},",
			"(?i)\\b(ac|armor class|rk|rüstungsklasse|ca|classe d.armure)\\s*:?\\s*\\d{1,2}\\b",
			"(?i)\\b(hp|hit points|tp|trefferpunkte|pv|points de vie)\\s*:?\\s*\\d{1,3}\\s*\\(\\s*\\d+\\s*[dw]\\s*\\d+",
			"(?i)\\b(speed|bewegungsrate|vitesse)\\s*:?\\s*\\d+([.,]\\d)? ?(ft|m\\b)",
			"(?i)\\b(str|stä|for)\\b[\\s\\S]{0,60}\\b(dex|ges)\\b[\\s\\S]{0,60}\\b(con|kon)\\b",
			"(?i)\\b(challenge|cr|herausforderungsgrad|hg|dangerosité|fp|facteur de puissance)\\s*:?\\s*\\d+(/\\d)?\\s*\\("), 4);

	private static final GameSystem SYSTEM = new GameSystem(GameKey.FIFTH_EDITION, "Fifth Edition",
			"Old roads, older ruins and something with too many teeth. Compatible with fifth edition", false,
			List.of(
					new SheetSection("What they are", List.of(
							choice("size", "Size", SIZES.toArray(String[]::new)),
							choice("challenge", "Challenge rating", challenges()),
							text("type", "Kind of creature"))),
					new SheetSection("Abilities", List.of(
							ability("Strength"), ability("Dexterity"), ability("Constitution"),
							ability("Intelligence"), ability("Wisdom"), ability("Charisma"))),
					new SheetSection("Defense", List.of(
							number("armorClass", "Armor Class", 1, 40), number("hitPoints", "Hit points", 1, 999),
							number("speed", "Speed in feet", 0, 200), number("initiative", "Initiative bonus", -10, 30),
							text("saves", "Trained saves"), text("resistances", "Resists or ignores"), text("senses", "Senses")))),
			TurnOrder.INITIATIVE, new Words("adventurer", "adventurers", "Game Master", "adventure", "bloodied"),
			new Battlefield(new Measure("ft", 5, true), CONDITIONS, Sceneries.FANTASTIC, AREAS, null),
			WRITING_GUIDANCE, PAINTING_GUIDANCE, SCENERY_GUIDANCE);

	@Override
	public GameSystem system() {
		return SYSTEM;
	}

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

	private static SheetField ability(String name) {
		return number(name.toLowerCase(Locale.ROOT), name, 1, 30);
	}

	private static String shortName(String ability) {
		return Character.toUpperCase(ability.charAt(0)) + ability.substring(1, 3);
	}

	private static String[] challenges() {
		return Stream.concat(Stream.of("0", "1/8", "1/4", "1/2"), IntStream.rangeClosed(1, 30).mapToObj(String::valueOf)).toArray(String[]::new);
	}

	@Override
	public CreatureSigns creatureSigns() {
		return CREATURES;
	}
}
