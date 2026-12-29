package ch.gdevxy.gemumasuta.assistant;

import ch.gdevxy.gemumasuta.assistant.domain.Story;
import ch.gdevxy.gemumasuta.play.EveningView;
import ch.gdevxy.gemumasuta.play.EveningView.Cue;
import ch.gdevxy.gemumasuta.play.EveningView.Find;
import ch.gdevxy.gemumasuta.play.EveningView.Spoken;
import ch.gdevxy.gemumasuta.ruleset.GameKeys;
import ch.gdevxy.gemumasuta.script.Detail;
import ch.gdevxy.gemumasuta.script.Hour;
import ch.gdevxy.gemumasuta.script.Mood;
import ch.gdevxy.gemumasuta.script.SessionId;
import ch.gdevxy.gemumasuta.script.SessionView;
import ch.gdevxy.gemumasuta.script.SessionView.SceneView;
import ch.gdevxy.gemumasuta.shared.Language;
import ch.gdevxy.gemumasuta.world.CampaignId;
import ch.gdevxy.gemumasuta.world.WorldView;
import ch.gdevxy.gemumasuta.world.WorldView.Attack;
import ch.gdevxy.gemumasuta.world.WorldView.CampaignView;
import ch.gdevxy.gemumasuta.world.WorldView.FactView;
import ch.gdevxy.gemumasuta.world.WorldView.Line;
import ch.gdevxy.gemumasuta.world.WorldView.Origin;
import ch.gdevxy.gemumasuta.world.WorldView.PersonView;
import ch.gdevxy.gemumasuta.world.WorldView.PlayerView;
import ch.gdevxy.gemumasuta.world.WorldView.SecretView;
import ch.gdevxy.gemumasuta.world.WorldView.Skill;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Stream;

/** A Shadowrun story halfway through its evening. */
public final class BerthNine {

	public static final UUID INES = id(1);
	public static final UUID TOLLIVER = id(2);
	public static final UUID VENN = id(3);
	public static final UUID GUARD = id(4);
	public static final UUID CARGO = id(11);
	public static final UUID DAUGHTER = id(12);
	public static final UUID SOLD = id(13);
	public static final UUID BAR = id(21);
	public static final UUID YARD = id(22);
	public static final UUID ROW = id(23);

	public static final CampaignId CAMPAIGN = new CampaignId(id(31));
	public static final SessionId SESSION = new SessionId(id(32));

	public static final WorldView WORLD = new WorldView(
			new CampaignView(CAMPAIGN, GameKeys.SHADOWRUN, null, "Berth Nine",
					"Ines Marrow hires the runners to steal a truck of tuna. The tuna is her father, an engineer everyone thinks is dead, kept frozen by Meridian Cold Chain.",
					"Rain, tired people, dry jokes", Stream.of("Vesper", "Latch", "Psalm", "Old Nine").map(name -> new PlayerView(UUID.randomUUID(), name, null)).toList(), 3),
			List.of(new PersonView(INES, "Ines Marrow", "The client", false, "Her father home before morning", "That he won't know her",
							"Early thirties, a good coat worn three winters too long, a full glass in front of her.",
							"Precise and quiet. When she is tired she stops choosing her words.", "You came. Good. Please sit where I can see the door.",
							List.of(new Line("The cargo", "Bluefin tuna. Real, and older than anyone at this table. My buyer is particular about the temperature, so please don't open it.",
											"She says it like the name of a street she doesn't live on"),
									new Line("The money", "Half now. Half when it's warm and brea... when it's delivered. I'm sorry. It has been a long day.", "Let the silence sit")),
							List.of(new Line("They're kind to her",
									"His name is Elias. He's my father. They told me he was dead, and I believed them for eleven years.", "Slow down")),
							"That she is afraid he deserved it.", Map.of("metatype", "Human", "body", "2"), List.of(), List.of(), "Commlink, a child's drawing of a tower", null, null, 1),
					new PersonView(TOLLIVER, "Tolliver Okafor", "Night foreman", false, "Eleven quiet shifts, then his pension",
							"Being the one who knew and said nothing", "An ork the size of a door, reading glasses on a cord, a flask of soup under one arm.",
							"Slow and courteous. Talks about boilers when he's nervous.",
							"Evening. You're not on my sheet, so I'm going to need you to be a mistake.",
							List.of(new Line("Row Fourteen", "Nobody goes in Fourteen. Compressor trouble. Lovely machines. You could hide anything behind a noise like that.",
									"He hears what he just said")),
							List.of(new Line("They ask him to help", "I've been writing it down. Every Sunday, every delivery. It's in my locker. I kept thinking someone would come and ask.", "")),
							"That he once put his hand on the door of Row Fourteen and heard something knock back.", Map.of("metatype", "Ork", "body", "7"),
							List.of(new Skill("Engineering", "11")), List.of(new Attack("Stun baton", "5S")), "Stun baton, a locker key", null, null, 1),
					new PersonView(VENN, "Dr. Venn", "Company physician", false, "Someone to ask her what she does here", "Having to answer",
							"An elf in a spotless coat, coffee gone cold in her hand.", "Clinical. Corrects small mistakes to avoid large ones.",
							"If you open that, he dies. If you ask me, he might not.",
							List.of(new Line("Who is in there", "The patient is male, sixty-one, and stable. He signed a consent form. It is not a very good signature.", "She knows it was forged")),
							List.of(new Line("They ask her to come along", "Nobody has asked me to go anywhere in nine years. Give me one minute. No. Don't. I'll use it.", "")),
							"That he has been awake twice, and both times asked for his daughter.", Map.of("metatype", "Elf"), List.of(), List.of(), "Medkit, a keycard to every door", null, null, 1),
					new PersonView(GUARD, "Meridian guard", "Three on the loading floor", true, "To get through the night", "Paperwork",
							"Rain jackets over cheap armour. One is doing a crossword.", "Bored, then very loud.", "Oi. Berth's closed.", List.of(), List.of(),
							"That they've been told to shoot the doctor first.", Map.of("metatype", "Human", "rating", "3"),
							List.of(), List.of(new Attack("Heavy pistol", "3P")), "Heavy pistol, a pen", null, null, 1)),
			List.of(new SecretView(CARGO, "The cargo is a living man, Elias Koh"), new SecretView(DAUGHTER, "Ines is his daughter"),
					new SecretView(SOLD, "Meridian knows the truck will be stolen tonight")),
			List.of(new FactView(id(41), "Tolliver's locker holds six years of notes", Origin.INVENTED)));

	public static final SessionView SCRIPT = new SessionView(SESSION, CAMPAIGN, 1, "Berth Nine", "",
			"It's one in the morning, and somebody has asked for you by name.",
			List.of(new Hour("01:00", "Ines waits in the booth"), new Hour("03:30", "Row Fourteen is unplugged"), new Hour("04:00", "The truck leaves Berth Nine")),
			List.of(new SceneView(BAR, "The Wet Match", "A bar on the Tacoma docks", Mood.INTERIOR, null, null,
							List.of("The Wet Match is the kind of bar that never quite closes. Steam on the windows.",
									"In the last booth, a woman in a good coat sits with her back to the wall. Her glass is full.",
									"\"It's a truck,\" she says. \"It leaves at four. I would like it to leave with you.\""),
							List.of(new Detail("Her coat pocket", "The corner of a child's drawing. A tall grey castle, with far too many windows.")), List.of(),
							List.of(INES), List.of(DAUGHTER), List.of("The lights dip, all at once, and come back."), null, 1),
					new SceneView(YARD, "Outside Berth Nine", "The container yard", Mood.INDUSTRIAL, null, null,
							List.of("The yard is a city of containers, stacked four high.", "On the steps, an enormous ork is eating soup. He sees you, and very carefully puts the lid back on."),
							List.of(new Detail("The power cables", "As thick as your arm, and new. They run past thirteen doors without stopping.")),
							List.of(new Detail("If they cut the power", "He dies within four minutes.")),
							List.of(TOLLIVER), List.of(CARGO), List.of("A foghorn, out on the water."), null, 1),
					new SceneView(ROW, "Row Fourteen", "Behind the scrubbed-out number", Mood.CLINICAL, null, null,
							List.of("The last door opens without a sound. Somebody oils it.", "At the end there's a pillar of steel and glass. There's a man in it."),
							List.of(), List.of(), List.of(VENN), List.of(CARGO), List.of(), null, 1)),
			2);

	public static final EveningView EVENING = new EveningView(id(51), SESSION, YARD, List.of(BAR, YARD), 0, Map.of(BAR, 3, YARD, 1), List.of(DAUGHTER),
			List.of(new Cue(id(52), BAR, "They order Ines some food", "The noodles arrive. She eats all of them without looking at them.",
							List.of(new Spoken("Ines Marrow", "I forgot that was a thing people did.", "")), "Ines trusts them a little", List.of(new Find(id(54), "Noodle voucher", "1", "Good for one bowl.", null, true)), true),
					new Cue(id(53), BAR, "They set fire to the bar", "The curtains go up.", List.of(), "The bar is gone", List.of(), false)),
			List.of("Ines hired them, half the money now", "Psalm got her to say Elias is her father"), null);

	public static final Story STORY = new Story(Games.SHADOWRUN, WORLD, Optional.of(SCRIPT), Optional.of(EVENING),
			Set.copyOf(EVENING.learned()));

	private BerthNine() {
	}

	public static WorldView worldIn(Language language) {
		var story = WORLD.campaign();
		return new WorldView(new CampaignView(story.id(), story.game(), language, story.title(), story.premise(), story.tone(), story.party(), story.version()),
				WORLD.people(), WORLD.secrets(), WORLD.facts());
	}

	private static UUID id(int number) {
		return new UUID(0, number);
	}
}
