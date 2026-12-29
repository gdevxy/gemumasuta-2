package ch.gdevxy.gemumasuta.assistant;

import ch.gdevxy.gemumasuta.ruleset.Battlefield.Measure;
import ch.gdevxy.gemumasuta.ruleset.Battlefield.Scenery;
import ch.gdevxy.gemumasuta.ruleset.Battlefield;
import ch.gdevxy.gemumasuta.ruleset.CombatProfile;
import ch.gdevxy.gemumasuta.ruleset.CreatureSigns;
import ch.gdevxy.gemumasuta.ruleset.GameKey;
import ch.gdevxy.gemumasuta.ruleset.GameKeys;
import ch.gdevxy.gemumasuta.ruleset.GameSystem;
import ch.gdevxy.gemumasuta.ruleset.GameSystem.FieldKind;
import ch.gdevxy.gemumasuta.ruleset.GameSystem.SheetField;
import ch.gdevxy.gemumasuta.ruleset.GameSystem.SheetSection;
import ch.gdevxy.gemumasuta.ruleset.GameSystem.TurnOrder;
import ch.gdevxy.gemumasuta.ruleset.GameSystem.Words;
import ch.gdevxy.gemumasuta.ruleset.Rulesets;
import ch.gdevxy.gemumasuta.shared.InvalidInputException;
import ch.gdevxy.gemumasuta.shared.NotFoundException;
import java.util.List;
import java.util.Map;
import java.util.stream.Stream;

/** Stands in for the ruleset context with the same sheet keys. */
public final class Games implements Rulesets {

	private static final Battlefield MODERN = new Battlefield(new Measure("m", 1, false), List.of("Prone"), new Scenery(List.of("INTERIOR", "STREET", "INDUSTRIAL", "CLINICAL", "OPEN_ROAD", "SKYLINE"),
			List.of("CONCRETE", "ASPHALT", "TILE", "WOOD", "GRASS", "METAL"), List.of("CAR", "VAN", "DESK", "CRATE", "CONTAINER", "BARREL", "BARRIER", "RUBBLE", "TABLE", "COUNTER", "SHELF", "WINDOW", "GATE", "FENCE", "NEON", "FIRE")), List.of(), null);

	public static final GameSystem SHADOWRUN = new GameSystem(GameKeys.SHADOWRUN, "Shadowrun, Sixth World",
			"The 2080s. Megacorporations are above the law, magic is back, and deniable criminals called shadowrunners do their dirty work.", false,
			List.of(new SheetSection("Attributes", Stream.concat(Stream.of(choice("metatype", "Human", "Elf", "Dwarf", "Ork", "Troll")),
							Stream.of("body", "agility", "reaction", "strength", "willpower", "logic", "intuition", "charisma", "edge", "magic").map(Games::number)).toList()),
					new SheetSection("Protection", List.of(number("armor"), number("rating")))),
			TurnOrder.INITIATIVE, new Words("runner", "runners", "game master", "run", "badly hurt"), MODERN,
			"Neon, rain and paperwork. Corporations are banal rather than evil: someone signed a form. Working people have tired jokes and good manners. "
					+ "Attributes run from 1 to 6, 3 is ordinary, orks and trolls are stronger. Leave magic out for people without it. "
					+ "Rating is how professional someone is as an opponent, from 0 to 10. Attack effects are short, such as 3P or 5S.", "Rain and neon.", "Wet streets.");

	public static final GameSystem PARANOIA = new GameSystem(GameKeys.PARANOIA, "Paranoia, Perfect Edition",
			"Alpha Complex, an underground city run by a well-meaning and dangerously confused computer. Everyone is a mutant, everyone is in a secret society, both are treason.",
			false,
			List.of(new SheetSection("Citizen", List.of(
							choice("clearance", "INFRARED", "RED", "ORANGE", "YELLOW", "GREEN", "BLUE", "INDIGO", "VIOLET", "ULTRAVIOLET"),
							number("violence"), number("brains"), number("chutzpah"), number("mechanics"), number("moxie"))),
					new SheetSection("Treason", List.of(text("mutantPower"), text("secretSociety"), number("treason")))),
			TurnOrder.CALLED, new Words("Troubleshooter", "Troubleshooters", "Gamemaster", "mission", "badly hurt"), MODERN,
			"Deadpan bureaucratic comedy. Fear and ignorance, cheerfully announced. Friend Computer is kind, literal and always listening. Happiness is mandatory. "
					+ "Names look like Name-R-SEC-1: a pun, a clearance letter, a three-letter sector and a clone number. "
					+ "Skills run from 0 to 5. Attack effects are short, such as Hurt or Maimed.", "Bright and cheerful surveillance.", "Clean corridors.");

	private static SheetField number(String key) {
		return new SheetField(key, key.substring(0, 1).toUpperCase() + key.substring(1), FieldKind.NUMBER, List.of(), 0, 99);
	}

	private static SheetField text(String key) {
		return new SheetField(key, key, FieldKind.TEXT, List.of(), null, null);
	}

	private static SheetField choice(String key, String... options) {
		return new SheetField(key, key, FieldKind.CHOICE, List.of(options), null, null);
	}

	@Override
	public List<GameSystem> all() {
		return List.of(SHADOWRUN, PARANOIA);
	}

	@Override
	public List<GameSystem> offered() {
		return all();
	}

	@Override
	public GameSystem offered(GameKey key) {
		return get(key);
	}

	@Override
	public GameSystem get(GameKey key) {
		return all().stream().filter(game -> game.key().equals(key)).findFirst().orElseThrow(() -> new NotFoundException("Game"));
	}

	@Override
	public Map<String, String> check(GameKey key, Map<String, String> sheet) {
		sheet.forEach((name, value) -> {
			SheetField field = get(key).sheet().stream().flatMap(section -> section.fields().stream()).filter(known -> known.key().equals(name))
					.findFirst().orElseThrow(() -> new InvalidInputException("Unknown field " + name));
			if (field.kind() == FieldKind.CHOICE && !field.options().contains(value)
					|| field.kind() == FieldKind.NUMBER && !value.matches("\\d{1,2}")) {
				throw new InvalidInputException(name + " is wrong");
			}
		});
		return sheet;
	}

	@Override
	public CombatProfile combatProfile(GameKey key, Map<String, String> sheet) {
		throw new UnsupportedOperationException();
	}

	@Override
	public List<CreatureSigns> creatureSigns() {
		return List.of();
	}
}
