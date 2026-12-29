package ch.gdevxy.gemumasuta.illustration;

import ch.gdevxy.gemumasuta.ruleset.GameKey;
import ch.gdevxy.gemumasuta.ruleset.GameKeys;
import ch.gdevxy.gemumasuta.ruleset.GameSystem;
import ch.gdevxy.gemumasuta.ruleset.GameSystem.FieldKind;
import ch.gdevxy.gemumasuta.ruleset.GameSystem.SheetField;
import ch.gdevxy.gemumasuta.ruleset.GameSystem.SheetSection;
import ch.gdevxy.gemumasuta.ruleset.GameSystem.TurnOrder;
import ch.gdevxy.gemumasuta.ruleset.GameSystem.Words;
import ch.gdevxy.gemumasuta.world.CampaignId;
import ch.gdevxy.gemumasuta.world.WorldView;
import ch.gdevxy.gemumasuta.world.WorldView.CampaignView;
import ch.gdevxy.gemumasuta.world.WorldView.PersonView;
import java.util.List;
import java.util.Map;
import java.util.UUID;

/** Invented people to paint. */
public final class People {

	public static final GameSystem SHADOWRUN = game(GameKeys.SHADOWRUN,
			new SheetField("metatype", "Metatype", FieldKind.CHOICE, List.of("Human", "Elf", "Dwarf", "Ork", "Troll"), null, null),
			"A rain-soaked near-future city where magic came back: neon, chrome, worn work clothes, corporate glass.");
	public static final GameSystem PARANOIA = game(GameKeys.PARANOIA,
			new SheetField("clearance", "Security clearance", FieldKind.CHOICE, List.of("INFRARED", "RED", "ORANGE"), null, null),
			"A sealed underground city run by a cheerful, paranoid computer: colour-coded jumpsuits, flickering strip lights, stained concrete.");

	private People() {
	}

	public static PersonView foreman(UUID portrait) {
		return person("Night foreman at a container yard", "An ork in his fifties with grey stubble, reading glasses pushed low on his nose, a hi-vis vest over a thick jumper, and a dented flask of soup in his hand",
				"Slow, warm, tired", Map.of("metatype", "Ork", "body", "7"), portrait);
	}

	public static PersonView physician() {
		return person("Private clinic physician", "An elf woman with silver-streaked hair pinned up and a spotless white coat",
				"Precise, polite, a little too calm", Map.of("metatype", "Elf"), null);
	}

	public static PersonView troubleshooter() {
		return person("Troubleshooter on a first mission", "A thin young man in a red jumpsuit one size too big, hair cropped badly, sweating",
				"Fast, whispering, agrees with everything", Map.of("clearance", "RED"), null);
	}

	public static WorldView worldOf(CampaignId campaign, PersonView person) {
		return new WorldView(new CampaignView(campaign, GameKeys.SHADOWRUN, null, "Cold Harbour", "", "", List.of(), 0),
				List.of(person), List.of(), List.of());
	}

	private static PersonView person(String role, String look, String voice, Map<String, String> sheet, UUID portrait) {
		return new PersonView(UUID.randomUUID(), "Maro Venn", role, false, "To sell the manifest", "That his daughter finds out", look, voice,
				"", List.of(), List.of(), "He never says who pays him", sheet, List.of(), List.of(), "", portrait, null, 1);
	}

	private static GameSystem game(GameKey key, SheetField choice, String painting) {
		var body = new SheetField("body", "Body", FieldKind.NUMBER, List.of(), 0, 99);
		return new GameSystem(key, key.value(), "", false, List.of(new SheetSection("Who they are", List.of(choice, body))),
				TurnOrder.INITIATIVE, new Words("", "", "", "", ""), null, "", painting, "Scenery: " + painting);
	}
}
