package ch.gdevxy.gemumasuta.ruleset.domain;

import static ch.gdevxy.gemumasuta.ruleset.domain.SheetFields.choice;
import static ch.gdevxy.gemumasuta.ruleset.domain.SheetFields.number;
import static ch.gdevxy.gemumasuta.ruleset.domain.SheetFields.text;

import ch.gdevxy.gemumasuta.ruleset.Battlefield;
import ch.gdevxy.gemumasuta.ruleset.Battlefield.AreaKind;
import ch.gdevxy.gemumasuta.ruleset.Battlefield.AreaShape;
import ch.gdevxy.gemumasuta.ruleset.Battlefield.Measure;
import ch.gdevxy.gemumasuta.ruleset.Battlefield.Pool;
import ch.gdevxy.gemumasuta.ruleset.CombatProfile;
import ch.gdevxy.gemumasuta.ruleset.CombatProfile.DamageTrack;
import ch.gdevxy.gemumasuta.ruleset.CombatProfile.Derived;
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

public class DrawSteel implements GameRules {

	private static final int AVERAGE_SPEED = 5;
	private static final int STAMINA_PER_LEVEL = 10;

	private static final List<String> CHARACTERISTICS = List.of("Might", "Agility", "Reason", "Intuition", "Presence");
	private static final List<String> CONDITIONS = List.of("Bleeding", "Dazed", "Frightened", "Grabbed", "Prone", "Restrained", "Slowed",
			"Surprised", "Taunted", "Weakened");

	private static final List<AreaKind> AREAS = List.of(
			new AreaKind("Burst", AreaShape.AROUND, 2),
			new AreaKind("Cube", AreaShape.SQUARE, 3),
			new AreaKind("Line", AreaShape.LINE, 10));

	private static final String WRITING_GUIDANCE = """
			Heroes against monsters, tyrants and the end of the world, told like the best fight scene in a film everybody loves. \
			The stakes are high and the people are warm. \
			Villains have a plan, a voice and a good reason to say it out loud. \
			A town is worth saving because of the baker in it.

			Write for the ear. \
			Short sentences with strong verbs, one clear picture each, and a longer one now and then before the blow lands. \
			Start with movement: a banner coming down, a bridge that shakes, a door that will not hold. \
			Places invite a fight: ledges, chains, braziers, a river with ice on it. \
			Name what can be climbed, dropped, pushed or set on fire, and let the players decide.

			Use the setting's words lightly: hero, keep, warlord, war band, the old empire. \
			Invent your own places, gods and creatures' names, and never use a published world's. \
			One made-up name in a sentence is plenty, and it can be said aloud at the first try.

			Avoid grim hopelessness, torture, prophecies that do the work for the heroes, stacked adjectives and speeches that explain the world. \
			Courage may be plain and a little funny. \
			Never say what the heroes do, think or feel.""";

	private static final String PAINTING_GUIDANCE = """
			A bold painted portrait, head and shoulders, seen from slightly below, a breath before something happens. \
			Hard rim light from behind in one strong color, a burning gate, a storm or a rising sun, and a cool fill from the front. \
			Broad, confident strokes, large clear shapes and a background that is only smoke, banners or sky.

			A real, particular face: scars, broken noses, grey in the beard, uneven features, any age and any build. \
			The person is about to speak or move, not posing. \
			Armor and cloth are used and repaired: a strap replaced with rope, a crest scratched off, wind in a torn cloak. \
			Magic is a color in the light and never covers the face.

			Every ancestry is people first, with believable anatomy. \
			A beast or a monster is painted as the living animal it is, heavy, scarred and breathing, in the same light.

			Avoid glossy skin, plastic or wooden textures, pin-up poses, raised weapons, symmetrical studio light, \
			lettering, logos, frames and any resemblance to existing characters, creatures or actors.""";

	private static final String SCENERY_GUIDANCE = """
			A bold painting of a place where something is about to be decided, seen from slightly below. \
			Hard light from behind in one strong color, a burning gate, a storm or a rising sun, and a cool fill from the front. \
			Broad, confident strokes, large clear shapes and a wide sky, smoke or a high ceiling.

			The place invites a fight: ledges, chains, braziers, a bridge, a river with ice on it. \
			It was built by an empire that is gone, and people have repaired it with rope and timber since. \
			Wind moves whatever can move. \
			Magic is a color in the light.

			Avoid glossy surfaces, grim hopelessness, heaps of skulls and glowing runes.""";

	private static final CreatureSigns CREATURES = new CreatureSigns(List.of(
			"(?i)\\blevel \\d+ (minion|horde|platoon|elite|leader|solo)\\b",
			"\\bEV\\s*:?\\s*\\d+",
			"(?i)\\bstamina\\s*:?\\s*\\d+|\\b\\d+\\s+stamina\\b",
			"(?i)\\bfree strike\\b",
			"(?i)\\bstability\\b",
			"(?i)\\bmight\\s*[+\u2212\u2013-]?\\s*\\d[\\s\\S]{0,40}\\bagility\\s*[+\u2212\u2013-]?\\s*\\d",
			"(?i)\\bspeed\\s*:?\\s*\\d+|\\b\\d+\\s+speed\\b"), 4);

	private static final GameSystem SYSTEM = new GameSystem(GameKey.DRAW_STEEL, "Draw Steel",
			"Heroes who stand together, monsters who fight dirty, and a world worth the trouble", false,
			List.of(
					new SheetSection("What they are", List.of(
							choice("size", "Size", "1T", "1S", "1M", "1L", "2", "3", "4", "5"),
							choice("organization", "Organization", "Minion", "Horde", "Platoon", "Elite", "Leader", "Solo"),
							choice("role", "Role", "Ambusher", "Artillery", "Brute", "Controller", "Defender", "Harrier", "Hexer", "Mount", "Support"),
							number("level", "Level", 1, 20))),
					new SheetSection("Characteristics", CHARACTERISTICS.stream().map(DrawSteel::characteristic).toList()),
					new SheetSection("In a fight", List.of(
							number("stamina", "Stamina", 1, 999), number("speed", "Speed", 0, 40),
							number("stability", "Stability", 0, 20), number("freeStrike", "Free strike", 0, 50),
							text("movement", "Moves by"), text("immunity", "Immunity"), text("weakness", "Weakness"),
							text("captain", "With captain")))),
			TurnOrder.SIDES, new Words("hero", "heroes", "Director", "adventure", "winded"),
			new Battlefield(new Measure("squares", 1, true), CONDITIONS, Sceneries.FANTASTIC, AREAS,
					new Pool("Malice", "Begin with the average Victories of the heroes. Each round adds one for every hero, and the number of the round", 1, 1)),
			WRITING_GUIDANCE, PAINTING_GUIDANCE, SCENERY_GUIDANCE);

	@Override
	public GameSystem system() {
		return SYSTEM;
	}

	@Override
	public CombatProfile combatProfile(Sheet sheet) {
		int stamina = sheet.number("stamina", usualStamina(sheet));
		return new CombatProfile(List.of(DamageTrack.pool("stamina", "Stamina", stamina, windedAt(sheet, stamina))), null, numbers(sheet), space(sheet), isMinion(sheet));
	}

	/** Minions are never winded: they go straight down. */
	private static int windedAt(Sheet sheet, int stamina) {
		return isMinion(sheet) ? stamina : Math.ceilDiv(stamina, 2);
	}

	private static boolean isMinion(Sheet sheet) {
		return organization(sheet).equals("Minion");
	}

	/** What most creatures of that level, role and organization have. */
	private static int usualStamina(Sheet sheet) {
		var role = sheet.text("role").orElse("");
		int forRole = switch (organization(sheet)) {
			case "Leader", "Solo" -> 30;
			default -> switch (role) {
				case "Brute", "Defender" -> 30;
				case "Ambusher", "Harrier", "Mount", "Support" -> 20;
				case "Artillery", "Controller", "Hexer" -> 10;
				default -> 0;
			};
		};
		double forOrganization = switch (organization(sheet)) {
			case "Minion" -> 0.125;
			case "Horde" -> 0.5;
			case "Elite", "Leader" -> 2;
			case "Solo" -> 5;
			default -> 1;
		};
		return (int) Math.ceil((STAMINA_PER_LEVEL * sheet.number("level", 1) + forRole) * forOrganization);
	}

	private static List<Derived> numbers(Sheet sheet) {
		var numbers = new ArrayList<Derived>();
		numbers.add(new Derived("Speed", sheet.number("speed", AVERAGE_SPEED) + sheet.text("movement").map(movement -> ", " + movement).orElse("")));
		numbers.add(new Derived("Stability", String.valueOf(sheet.number("stability", 0))));
		numbers.add(new Derived("Free strike", String.valueOf(sheet.number("freeStrike", 1))));
		numbers.add(new Derived("Characteristics", CHARACTERISTICS.stream()
				.map(name -> name + " " + Sheet.signed(sheet.number(name.toLowerCase(Locale.ROOT), 0))).collect(Collectors.joining(", "))));
		sheet.text("immunity").ifPresent(immunity -> numbers.add(new Derived("Immunity", immunity)));
		sheet.text("weakness").ifPresent(weakness -> numbers.add(new Derived("Weakness", weakness)));
		sheet.text("captain").ifPresent(captain -> numbers.add(new Derived("With captain", captain)));
		return List.copyOf(numbers);
	}

	private static String organization(Sheet sheet) {
		return sheet.text("organization").orElse("Platoon");
	}

	/** Everybody of size 1 takes one square, whether they are 1T or 1L. */
	private static int space(Sheet sheet) {
		return sheet.text("size").map(size -> size.charAt(0) - '0').orElse(1);
	}

	private static SheetField characteristic(String name) {
		return number(name.toLowerCase(Locale.ROOT), name, -5, 5);
	}

	@Override
	public CreatureSigns creatureSigns() {
		return CREATURES;
	}
}
