package ch.gdevxy.gemumasuta.ruleset.domain;

import static ch.gdevxy.gemumasuta.ruleset.domain.SheetFields.choice;
import static ch.gdevxy.gemumasuta.ruleset.domain.SheetFields.number;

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
import ch.gdevxy.gemumasuta.ruleset.GameSystem.SheetSection;
import ch.gdevxy.gemumasuta.ruleset.GameSystem.TurnOrder;
import ch.gdevxy.gemumasuta.ruleset.GameSystem.Words;
import java.util.Collections;
import java.util.List;

public class ShadowrunSixthWorld implements GameRules {

	private static final int AVERAGE_ATTRIBUTE = 3;
	private static final int UNARMORED = 0;
	private static final int SMALLEST_TRACK = 8;
	private static final int INITIATIVE_DICE = 1;

	private static final List<AreaKind> AREAS = List.of(
			new AreaKind("Blast", AreaShape.CIRCLE, 5),
			new AreaKind("Cone", AreaShape.CONE, 6),
			new AreaKind("Line", AreaShape.LINE, 10));

	private static final String WRITING_GUIDANCE = """
			The 2080s: rain on neon, corporations that own the water and the police, magic in cheap apartments. \
			Everyone is tired and everyone owes somebody. \
			Under the cynicism there is warmth: people share noodles, remember a dead friend's birthday, \
			and keep a promise that costs them.

			Write for the ear. \
			Short sentences, one clear picture each, with a longer one now and then to let the voice breathe. \
			Start with a sound, a smell or something somebody is doing, never with history. \
			Pick the odd concrete detail: a troll's reading glasses, a guard's packed lunch. \
			Let people talk around what they want, make dry jokes, and leave things unsaid. \
			Give each speaker a rhythm of their own, so the listener knows who it is without a name.

			Use the setting's words lightly: runner, fixer, Mr. Johnson, nuyen, commlink, corp, astral, the Matrix. \
			One in a sentence is plenty, and the sentence must make sense to somebody who does not know it.

			Avoid speeches that explain the world, stacked adjectives, chosen ones, spotless heroes and villains who are evil for fun. \
			Menace is quiet and polite. \
			Violence is quick, and somebody has to clean up. \
			Never say what the runners do, think or feel.""";

	private static final String PAINTING_GUIDANCE = """
			A cinematic painted portrait, head and shoulders, seen at eye level by somebody sitting across the table. \
			Night, after rain. \
			One strong colored light from the side, such as a magenta or cyan sign out of frame, \
			against a weak warm light from a lamp, a stove or a screen. \
			The rest falls into deep blue-black shadow. \
			Loose, visible brushwork in the background and careful detail in the eyes, mouth and hands.

			A real, particular face: pores, scars, tiredness, uneven features, any age and any build. \
			The person is caught in the middle of a thought, not posing. \
			Clothes are practical and worn: damp collars, repaired seams, armor hidden under a good coat. \
			Technology is used and slightly dirty: a scratched implant, a cable, a chipped chrome finger. \
			Magic is a small wrong thing in the light, never fireworks.

			Elves, dwarfs, orks and trolls are people first, with believable anatomy: \
			pointed ears, tusks, horns and heavy bones that belong to the skull they grow from.

			Avoid glossy skin, plastic or wooden textures, pin-up poses, raised weapons, symmetrical studio light, \
			lettering, logos, frames and any resemblance to existing characters or actors.""";

	private static final String SCENERY_GUIDANCE = """
			A cinematic painting of a near-future city that never dries: night or grey daylight, wet ground that doubles every lamp. \
			One strong colored light, magenta or cyan, against a weak warm one from a window, a stove or a screen. \
			The rest falls into deep blue-black shadow. \
			Loose, visible brushwork at the edges and careful detail where the eye rests.

			Everything is used and repaired: cables along a wall, a dented shutter, steam from a grate, a plastic chair somebody mended. \
			Large, clean corporate buildings stand far off and look down on it. \
			Magic is a small wrong thing in the light, never fireworks.

			Avoid glossy surfaces, spotless streets, flying cars and glowing signs with letters on them.""";

	private static final List<String> CONDITIONS = List.of("Blinded", "Burning", "Confused", "Corrosive", "Dazed", "Deafened", "Frightened",
			"Hobbled", "Immobilized", "Invisible", "Nauseated", "Panicked", "Poisoned", "Prone", "Stunned", "Zapped");

	private static final CreatureSigns CREATURES = new CreatureSigns(List.of(
			"\\bB\\s*\\|?\\s+A\\s*\\|?\\s+R\\s*\\|?\\s+S\\s*\\|?\\s+W\\s*\\|?\\s+L\\s*\\|?\\s+I\\s*\\|?\\s+C\\b|\\bK\\s*\\|?\\s+G\\s*\\|?\\s+R\\s*\\|?\\s+S\\s*\\|?\\s+W\\s*\\|?\\s+L\\s*\\|?\\s+I\\s*\\|?\\s+C\\b",
			"(?i)\\b(condition monitor|zustandsmonitor|moniteur de condition)\\b",
			"(?i)\\b(initiative)\\b[^\\n]{0,20}\\d+\\s*\\+\\s*\\d+\\s*[dw]6?",
			"(?i)\\b(defense rating|verteidigungswert|score défensif|dr)\\s*:?\\s*\\d+",
			"(?i)\\b(skills|fertigkeiten|compétences)\\s*:?\\s*\\p{L}+[^\\n]{0,30}\\d"), 3);

	private static final GameSystem SYSTEM = new GameSystem(GameKey.SHADOWRUN, "Shadowrun, Sixth World",
			"Megacorporations, magic and people who work in the shadows, in the 2080s", false,
			List.of(
					new SheetSection("Who they are", List.of(
							choice("metatype", "Metatype", "Human", "Elf", "Dwarf", "Ork", "Troll"),
							number("rating", "Professional rating"))),
					new SheetSection("Physical", List.of(
							number("body", "Body"), number("agility", "Agility"),
							number("reaction", "Reaction"), number("strength", "Strength"))),
					new SheetSection("Mental", List.of(
							number("willpower", "Willpower"), number("logic", "Logic"),
							number("intuition", "Intuition"), number("charisma", "Charisma"))),
					new SheetSection("Special", List.of(
							number("edge", "Edge"), number("magic", "Magic"), number("armor", "Armor"),
							number("initiativeDice", "Initiative dice")))),
			TurnOrder.INITIATIVE, new Words("runner", "runners", "gamemaster", "run", "badly hurt"),
			new Battlefield(new Measure("m", 1, false), CONDITIONS, Sceneries.MODERN, AREAS, null),
			WRITING_GUIDANCE, PAINTING_GUIDANCE, SCENERY_GUIDANCE);

	@Override
	public GameSystem system() {
		return SYSTEM;
	}

	@Override
	public CombatProfile combatProfile(Sheet sheet) {
		int body = attribute(sheet, "body");
		int reflexes = attribute(sheet, "reaction") + attribute(sheet, "intuition");
		return new CombatProfile(
				List.of(track("physical", "Physical", body), track("stun", "Stun", attribute(sheet, "willpower"))),
				new Initiative(reflexes, Math.max(INITIATIVE_DICE, sheet.number("initiativeDice", INITIATIVE_DICE)), 6, false),
				List.of(new Derived("Defense Rating", String.valueOf(body + sheet.number("armor", UNARMORED))),
						new Derived("Dodge", dice(reflexes)),
						new Derived("Resist damage", dice(body))), 1, false);
	}

	private static int attribute(Sheet sheet, String key) {
		return sheet.number(key, AVERAGE_ATTRIBUTE);
	}

	private static DamageTrack track(String key, String label, int attribute) {
		int boxes = SMALLEST_TRACK + Math.ceilDiv(attribute, 2);
		return new DamageTrack(key, label, Collections.nCopies(boxes, ""), boxes, Math.ceilDiv(boxes * 3, 5));
	}

	private static String dice(int count) {
		return count == 1 ? "1 die" : count + " dice";
	}

	@Override
	public CreatureSigns creatureSigns() {
		return CREATURES;
	}
}
