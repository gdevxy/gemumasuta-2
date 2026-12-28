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
import ch.gdevxy.gemumasuta.ruleset.CreatureSigns;
import ch.gdevxy.gemumasuta.ruleset.GameKey;
import ch.gdevxy.gemumasuta.ruleset.GameSystem;
import ch.gdevxy.gemumasuta.ruleset.GameSystem.SheetSection;
import ch.gdevxy.gemumasuta.ruleset.GameSystem.TurnOrder;
import ch.gdevxy.gemumasuta.ruleset.GameSystem.Words;
import java.util.ArrayList;
import java.util.List;

public class ParanoiaPerfectEdition implements GameRules {

	private static final int AVERAGE_VIOLENCE = 1;
	private static final String LOWEST_CLEARANCE = "Infrared";
	private static final List<String> WOUNDS = List.of("Hurt", "Injured", "Maimed", "Dead");

	private static final List<AreaKind> AREAS = List.of(
			new AreaKind("Blast", AreaShape.CIRCLE, 3),
			new AreaKind("Cone", AreaShape.CONE, 4),
			new AreaKind("Line", AreaShape.LINE, 10));

	private static final String WRITING_GUIDANCE = """
			Alpha Complex is an underground city run by Friend Computer, who loves everyone and is always helpful. \
			That is the horror and the joke. \
			Happiness is mandatory, everything is fine, and everyone is guilty of something: \
			a mutant power, a secret society, or a pen of the wrong color.

			Write cheerful bureaucratic menace with a straight face. \
			The calmer and kinder the voice, the funnier the threat. \
			Build jokes for the ear: a reassuring announcement, a second one, then the small correction that ruins both. \
			Put the funniest word last. \
			Officials are polite, terrified and quoting a form. \
			Give forms, products and slogans exact, silly names. \
			Friend Computer speaks in short, bright sentences, says "citizen", and never raises its voice.

			Security clearance follows the rainbow from Infrared up to Ultraviolet. \
			Who may touch, know or walk on what is a daily danger, and asking about it is suspicious.

			Troubleshooters die often, suddenly and comically, and the next clone arrives with paperwork about the last one. \
			Keep death slapstick: smoke, boots, an invoice. \
			Never linger on pain.

			Avoid winking at the audience, random nonsense, modern politics, cruelty without a punchline, and gloom. \
			Every order should make sense to whoever gave it. \
			Never decide what the troubleshooters do.""";

	private static final String PAINTING_GUIDANCE = """
			A mid-century propaganda poster crossed with a badly timed identity photo. \
			Gouache and screen print: flat, bold shapes, hard-edged shadows, slight misregistration of the inks and visible paper grain. \
			Head and shoulders, square to the viewer, a little too close.

			Even, merciless fluorescent light, with no night and no mystery. \
			The background is one plain color with a simple geometric motif, such as rays, pipes or a round camera lens watching from a corner. \
			The palette is limited to three or four inks. \
			The person's security clearance color dominates the jumpsuit: \
			black for Infrared, white for Ultraviolet, otherwise the color itself.

			The comedy is in the face. \
			The mouth performs perfect happiness while the eyes know exactly what is about to happen. \
			Push the features towards caricature, but keep the person human and likeable. \
			Add one small thing that has gone wrong: singed hair, a bandage, a badge pinned upside down, a trace of smoke.

			Robots are rounded, enamelled household appliances with too much confidence.

			Avoid realism, neon, rain, gore, grim shadows, lettering, logos, real political symbols \
			and any resemblance to existing characters or artwork.""";

	private static final String SCENERY_GUIDANCE = """
			A mid-century propaganda poster of a sealed underground city that is perfectly happy. \
			Gouache and screen print: flat, bold shapes, hard-edged shadows, slight misregistration of the inks and visible paper grain. \
			Three or four bright inks on cream, seen straight on, almost symmetrical.

			Even, merciless fluorescent light, with no sky, no night and no mystery. \
			Pipes, ducts, rounded doors, conveyor belts and colored stripes on the floor that say who may walk where. \
			A round camera lens watches from somewhere. \
			Everything is tidy apart from one small thing that has gone wrong: a leak, a scorch mark, a door hung upside down.

			Avoid realism, neon, rain, gore, grim shadows and real political symbols.""";

	private static final List<String> CONDITIONS = List.of("Confused", "On fire", "Prone", "Radioactive", "Stunned", "Stuck", "Under arrest");

	private static final CreatureSigns CREATURES = new CreatureSigns(List.of(
			"(?i)\\b(security )?clearance\\s*:?\\s*(infrared|red|orange|yellow|green|blue|indigo|violet|ultraviolet)\\b",
			"(?i)\\bviolence\\s*:?\\s*[+-]?\\d",
			"(?i)\\bbrains\\s*:?\\s*[+-]?\\d",
			"(?i)\\bchutzpah\\s*:?\\s*[+-]?\\d",
			"(?i)\\bmechanics\\s*:?\\s*[+-]?\\d",
			"(?i)\\b(moxie|wounds|health)\\s*:?\\s*\\d"), 3);

	private static final GameSystem SYSTEM = new GameSystem(GameKey.PARANOIA, "Paranoia, Perfect Edition",
			"A happy underground city, a helpful Computer and traitors everywhere", false,
			List.of(
					new SheetSection("Citizen", List.of(
							choice("clearance", "Security clearance", LOWEST_CLEARANCE, "Red", "Orange", "Yellow",
									"Green", "Blue", "Indigo", "Violet", "Ultraviolet"))),
					new SheetSection("Stats", List.of(
							number("violence", "Violence"), number("brains", "Brains"),
							number("chutzpah", "Chutzpah"), number("mechanics", "Mechanics"),
							number("moxie", "Moxie"))),
					new SheetSection("Secrets", List.of(
							text("mutantPower", "Mutant power"), text("secretSociety", "Secret society"),
							number("treason", "Treason stars")))),
			TurnOrder.CALLED, new Words("Troubleshooter", "Troubleshooters", "Gamemaster", "mission", "badly hurt"),
			new Battlefield(new Measure("m", 1, false), CONDITIONS, Sceneries.MODERN, AREAS, null),
			WRITING_GUIDANCE, PAINTING_GUIDANCE, SCENERY_GUIDANCE);

	@Override
	public GameSystem system() {
		return SYSTEM;
	}

	@Override
	public CombatProfile combatProfile(Sheet sheet) {
		return new CombatProfile(List.of(new DamageTrack("wounds", "Wounds", WOUNDS, WOUNDS.size(), WOUNDS.indexOf("Maimed") + 1)), null, numbers(sheet), 1, false);
	}

	private static List<Derived> numbers(Sheet sheet) {
		var numbers = new ArrayList<Derived>();
		numbers.add(new Derived("Clearance", sheet.text("clearance").orElse(LOWEST_CLEARANCE)));
		numbers.add(new Derived("Violence", String.valueOf(sheet.number("violence", AVERAGE_VIOLENCE))));
		sheet.text("moxie").ifPresent(moxie -> numbers.add(new Derived("Moxie", moxie)));
		sheet.text("mutantPower").ifPresent(power -> numbers.add(new Derived("Mutant power", power)));
		return List.copyOf(numbers);
	}

	@Override
	public CreatureSigns creatureSigns() {
		return CREATURES;
	}
}
