package ch.gdevxy.gemumasuta.assistant.domain.prompt;

import ch.gdevxy.gemumasuta.ruleset.Battlefield.Scenery;
import ch.gdevxy.gemumasuta.ruleset.GameSystem;
import ch.gdevxy.gemumasuta.ruleset.GameSystem.SheetField;
import ch.gdevxy.gemumasuta.script.DayTime;
import ch.gdevxy.gemumasuta.script.Mood;
import ch.gdevxy.gemumasuta.script.Season;
import ch.gdevxy.gemumasuta.script.Thing;
import ch.gdevxy.gemumasuta.script.Weather;
import java.util.TreeMap;
import java.util.stream.Collectors;
import java.util.stream.Stream;

/** What a finished person, scene and session consist of, said once for every task that writes them. */
final class Shapes {

	private static final String SCENE = """
			A scene is a place or a situation, not a step in a sequence. The players may arrive from anywhere, at any time, in any mood,
			so it never says how they got there, what they did before, or what they will do next.
			- name: what the game master would call it. place: where that is, in a few words.
			- readAloud: 3 to 5 paragraphs of 1 to 4 sentences, for the moment they arrive. The first says where they are. Each adds one thing worth seeing.
			  The last leaves something in the room that asks for a reaction: a person who has noticed them, a question, a thing that moves.
			- lookCloser: exactly 3 things from the read-aloud text or beside it. "what" names the thing in a few words, as a player would ask for it.
			  "text" is 1 to 3 sentences that reward the question with something they did not know. This is where a secret starts to show:
			  give evidence they can put together, not the conclusion. One look shows one piece, never a file that explains everything.
			- notes: 1 to 3, for the game master alone and never read out. "what" is a short title, "text" is 1 to 4 sentences:
			  what is hard here and what happens when it fails, what is really going on, or what helps when the players are stuck.
			- people: handles of those who are there. secrets: handles of the secrets that can truly come out here,
			  through something to look at or someone to talk to.
			- moments: 2 small events, each 2 to 4 sentences, for reading while the game master thinks. Something happens, it raises an eyebrow,
			  and it changes nothing that matters.
			""";

	private static final String FIGHT = """
			The fight, when there is one:
			- name: the place, in two or three words. begin: 2 or 3 sentences to read as it breaks out. Something falls, breaks or lights up.
			- plan: for the game master, 2 to 4 sentences. What the opponents want, where they go on this map, who hesitates, and when they stop.
			  People do not fight to the death over a job.
			- twist: for the game master, what changes in the second or third round, with a sentence that can be read aloud. The ground, the light or the sides change.
			- endings: exactly 3. "when" is a few words, "text" is 2 or 3 sentences to read. One is the players winning, one is the other side giving up
			  or finding out something, one is the players leaving or losing. None says how the players feel.
			- map: squares of %s, seen from above. x runs from 0 at the left to width - 1, y from 0 at the top to height - 1.
			  A piece covers w by h squares, starting at its top left square. A room is about 18 to 26 wide and 12 to 18 high.
			  WALL blocks the way and the view, COVER can be hidden behind, DOOR is an opening, LIGHT is only decoration.
			  Indoors, draw the outer walls one square thick, as separate pieces that leave a gap where each DOOR piece goes.
			  Outdoors, no outer walls. Place 5 to 10 pieces of COVER or VEHICLE where such things would really stand, with ways around them.
			  "thing" says what a piece really is, and is empty for a plain one. Behind each stands how many squares it usually covers.
			%s
			  "ground" of the map and of a room is one of %s.
			  rooms: the floors inside walls, without the walls themselves. A room players cannot see into yet is unexplored,
			  but never the one where they start. Outdoors there may be none.
			  What begin, plan and twist mention stands on the map.
			- foes: 2 to 6. "person" is a handle, and a kind of person can stand there several times. "name" is a short nickname a player could shout,
			  different for each, taken from something visible.
			- playerSpots: one for each player's character, 4 when they are not named. Together near where they come in,
			  at least 6 squares from the closest opponent. Nobody stands on a piece.
			""";

	private static final String PLAN = """
			- opening: 4 to 7 sentences to read aloud before the first scene. It ends with a reason to act now.
			- timeline: 4 to 6 hours. "at" is a clock time or a moment, "what" is what happens then if the players do nothing.
			- scenes: 5 to 7, each reachable without having seen the others. Different kinds of places, moods and ways to be stuck.
			  "idea" is 2 to 4 sentences for the person who will write the scene out: what is there, what is wrong with it, who wants what from whom,
			  and by which concrete object or person each of its secrets could come out. Name those objects.
			  "people" and "secrets" are handles. "fight" says who fights over what and why there, and is empty when there is none. One or two scenes have a fight.
			""";

	private static final String ATMOSPHERE = """
			- atmosphere: a list with one entry when the story says or suggests what time of day it is, and otherwise an empty list.
			  "time" is one of %s, "season" one of %s, "weather" one of %s.
			  Season and weather are empty when nothing says or suggests them. Do not make them up.
			  It agrees with the text of the scene, the timeline, and the season and weather of the other scenes.
			""".formatted(names(DayTime.values()), names(Season.values()), names(Weather.values()));

	private Shapes() {
	}

	static String scene(GameSystem game) {
		return SCENE + moods(game) + ATMOSPHERE + FIGHT.formatted(game.battlefield().measure().inWords(), things(game.battlefield().scenery()),
				String.join(", ", game.battlefield().scenery().grounds()));
	}

	static String plan(GameSystem game) {
		return PLAN + moods(game) + ATMOSPHERE;
	}

	private static String moods(GameSystem game) {
		return "- mood: the kind of place, one of "
				+ game.battlefield().scenery().moods().stream().map(mood -> Mood.valueOf(mood).explained()).collect(Collectors.joining(", ")) + ".\n";
	}

	private static String names(Enum<?>[] values) {
		return Stream.of(values).map(Enum::name).collect(Collectors.joining(", "));
	}

	private static String things(Scenery scenery) {
		var known = scenery.things().stream().map(Thing::valueOf).collect(Collectors.groupingBy(Thing::kind, TreeMap::new,
				Collectors.mapping(thing -> thing.name() + " " + thing.usualSize(), Collectors.joining(", "))));
		return known.entrySet().stream().map(kind -> "  " + kind.getKey() + ": " + kind.getValue() + ".").collect(Collectors.joining("\n"));
	}

	static String person(GameSystem game) {
		return """
				A person is what they want and what they hide.
				- name, and role: what they are in this story, in a few words. group is true only for a kind of person met several at a time, such as a guard.
				- wants and fears: one short line each, concrete enough to act on. "Eleven quiet shifts, then the pension", not "security".
				- look: 1 or 2 sentences to read aloud. What a stranger sees in three seconds, with one thing that does not fit.
				- voice: how to play them, in 1 or 2 short sentences. A habit of speech the game master can really do.
				- hello: the first thing they say to strangers, 1 to 3 sentences. After it, the table knows who this is.
				- ask: 3 or 4 topics the players will surely ask about. "topic" is 1 to 4 words. "say" is the exact answer, 2 to 4 short sentences,
				  up to 45 words. "how" is a short note on how to say it, or that it is a lie, and may be empty.
				  An answer gives something usable, and lets something else slip.
				- push: 2 moments when it gets serious. "topic" says what brings it about, such as "They're kind to her". "say" is what comes out then.
				  This is where a secret they know can be told, in their own words.
				- never: one thing they will not admit, even then. A clause that starts with "That".
				- gear: what they carry, in a few words, with one personal thing.
				- skills: 3 to 6 things they are good at, by the names the game uses. "level" is short, in the game's usual notation.
				- attacks: only if they would really fight. "effect" is short, in the game's usual notation.
				- sheet: pairs of key and value. Use only these keys, with values that suit an ordinary person of this kind, and leave out what does not apply:
				""" + fields(game);
	}

	static String fields(GameSystem game) {
		return game.sheet().stream().flatMap(section -> section.fields().stream()).map(Shapes::field).collect(Collectors.joining());
	}

	private static String field(SheetField field) {
		return "  " + field.key() + ": " + field.label() + switch (field.kind()) {
			case NUMBER -> ", a whole number from " + field.least() + " to " + field.most() + "\n";
			case TEXT -> ", a few words\n";
			case CHOICE -> ", exactly one of " + String.join(" / ", field.options()) + "\n";
		};
	}
}
