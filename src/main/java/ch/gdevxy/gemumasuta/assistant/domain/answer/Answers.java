package ch.gdevxy.gemumasuta.assistant.domain.answer;

import ch.gdevxy.gemumasuta.script.Ground;
import ch.gdevxy.gemumasuta.script.Mood;
import ch.gdevxy.gemumasuta.script.PieceKind;
import ch.gdevxy.gemumasuta.world.Track;
import java.util.List;

/**
 * The shapes the writer fills in. People and secrets are handles, never ids.
 * What may be missing is a list, because every field is required of the writer.
 */
public final class Answers {

	private Answers() {
	}

	public record Questions(List<Question> questions) {
	}

	public record Question(String question, List<String> suggestions) {
	}

	public record Sketch(String title, String premise, String tone, List<SketchedSecret> secrets, List<SketchedPerson> people, Plan session) {
	}

	public record SketchedSecret(String handle, String text) {
	}

	public record SketchedPerson(String handle, String name, String role, boolean group, String wants, String fears, String look,
			String voice, String never, List<String> knows) {
	}

	public record Plan(String title, String recap, String opening, List<Hour> timeline, List<PlannedScene> scenes) {
	}

	public record Hour(String at, String what) {
	}

	public record PlannedScene(String name, String place, Mood mood, List<Atmosphere> atmosphere, String idea, List<String> people,
			List<String> secrets, String fight) {
	}

	/** The names of a {@code DayTime}, a {@code Season} and a {@code Weather}. The last two are empty when nobody knows. */
	public record Atmosphere(String time, String season, String weather) {
	}

	public record Person(String name, String role, boolean group, String wants, String fears, String look, String voice, String hello,
			List<Line> ask, List<Line> push, String never, List<SheetValue> sheet, List<Skill> skills, List<Attack> attacks, String gear) {
	}

	public record Line(String topic, String say, String how) {
	}

	public record SheetValue(String key, String value) {
	}

	public record Skill(String name, String level) {
	}

	public record Attack(String name, String effect) {
	}

	public record Scene(String name, String place, Mood mood, List<Atmosphere> atmosphere, List<String> readAloud, List<Detail> lookCloser,
			List<Detail> notes, List<String> people, List<String> secrets, List<String> moments, List<Fight> fight) {
	}

	public record Detail(String what, String text) {
	}

	public record Fight(String name, String begin, String plan, String twist, List<Ending> endings, BattleMap map, List<Foe> foes, List<Spot> playerSpots) {
	}

	public record Ending(String when, String text) {
	}

	public record BattleMap(int width, int height, Ground ground, List<Room> rooms, List<Piece> pieces) {
	}

	public record Room(String name, int x, int y, int w, int h, Ground ground, boolean unexplored) {
	}

	/** @param thing the name of a {@code Thing}, or empty for a plain one */
	public record Piece(PieceKind kind, String thing, int x, int y, int w, int h) {
	}

	public record Foe(String person, String name, int x, int y) {
	}

	public record Spot(int x, int y) {
	}

	public record Cue(String read, List<Spoken> lines, String note, List<Find> finds) {
	}

	/**
	 * @param from the handle of the passage that describes it, or empty
	 * @param inBook what the passage calls it, word for word, or empty
	 */
	public record Find(String name, String amount, String about, String from, String inBook) {
	}

	public record Spoken(String who, String say, String how) {
	}

	public record Music(List<Piece> pieces) {

		public record Piece(String title, String by, String why, Track.During during) {
		}
	}

	public record Gaps(List<Gap> gaps, List<Chance> chances) {
	}

	public record Gap(String question, String why, String suggestion) {
	}

	public record Chance(String secret, String suggestion) {
	}

	public record Aftermath(List<Move> moves) {
	}

	public record Move(String person, String text) {
	}

	public record SearchWords(List<String> searches) {
	}

	/** What to look for in books of another language. */
	public record BookWords(List<String> request, List<PersonWords> people) {
	}

	public record PersonWords(String person, List<String> words) {
	}

	/** @param from handles of the passages it rests on, here and below */
	public record BookAnswer(String answer, List<String> from, List<Said> steps, List<Roll> rolls, List<Table> table, List<Said> exceptions) {
	}

	public record Said(String text, List<String> from) {
	}

	public record Roll(String who, String roll, String against, List<String> from) {
	}

	public record Table(List<String> head, List<Row> rows, List<String> from) {
	}

	public record Row(List<String> cells) {
	}

	/**
	 * @param people the one who was asked for, or nobody
	 * @param others the names of those who also begin on the page
	 * @param from handles of the passages that describe the one
	 */
	public record FromBook(List<Person> people, List<String> others, List<String> from) {
	}
}
