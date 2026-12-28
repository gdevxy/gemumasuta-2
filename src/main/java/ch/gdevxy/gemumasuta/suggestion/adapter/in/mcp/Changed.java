package ch.gdevxy.gemumasuta.suggestion.adapter.in.mcp;

import static ch.gdevxy.gemumasuta.suggestion.adapter.in.mcp.Suggested.each;

import ch.gdevxy.gemumasuta.script.Detail;
import ch.gdevxy.gemumasuta.script.Ending;
import ch.gdevxy.gemumasuta.script.Hour;
import ch.gdevxy.gemumasuta.script.Mood;
import ch.gdevxy.gemumasuta.suggestion.domain.Field;
import ch.gdevxy.gemumasuta.suggestion.domain.Rewording;
import ch.gdevxy.gemumasuta.suggestion.domain.Rows;
import ch.gdevxy.gemumasuta.suggestion.domain.Subject;
import ch.gdevxy.gemumasuta.suggestion.domain.Wish;
import ch.gdevxy.gemumasuta.world.WorldView.Attack;
import ch.gdevxy.gemumasuta.world.WorldView.Line;
import ch.gdevxy.gemumasuta.world.WorldView.Skill;
import java.util.EnumMap;
import java.util.List;
import java.util.Map;
import java.util.function.Function;
import java.util.stream.Stream;
import org.springframework.ai.tool.annotation.ToolParam;

/** The form in which an assistant writes what should become different. The descriptions are read by the assistant. */
final class Changed {

	private static final String WHY = "Why, in one short sentence for the game master";
	private static final String WHOLE = "The whole list as it should be, because it replaces the one there is";

	private static final String AS_READ = "Copy \"readAs\" of it exactly from the answer in which you read it, with ";

	private Changed() {
	}

	record Story(@ToolParam(description = AS_READ + "read_story") String readAs,
			@ToolParam(required = false) String title,
			@ToolParam(required = false) String premise,
			@ToolParam(required = false) String tone,
			@ToolParam(required = false, description = WHY) String reason) {

		Wish toWish(String id) {
			return new Words().text(Field.STORY_TITLE, title).text(Field.PREMISE, premise).text(Field.TONE, tone).toWish(Subject.STORY, id, readAs, reason);
		}
	}

	record Person(@ToolParam(description = "The id of the person, from read_story") String id,
			@ToolParam(description = AS_READ + "read_story") String readAs,
			@ToolParam(required = false) String name,
			@ToolParam(required = false) String role,
			@ToolParam(required = false, description = "True for a kind of person met several at a time, such as a guard") Boolean group,
			@ToolParam(required = false) String wants,
			@ToolParam(required = false) String fears,
			@ToolParam(required = false) String look,
			@ToolParam(required = false) String voice,
			@ToolParam(required = false) String hello,
			@ToolParam(required = false, description = WHOLE) List<Line> ask,
			@ToolParam(required = false, description = WHOLE) List<Line> push,
			@ToolParam(required = false) String never,
			@ToolParam(required = false, description = "Only the values that become different, by the key of the field from how_to_write. An empty one takes the value away") Map<String, String> sheet,
			@ToolParam(required = false, description = WHOLE) List<Skill> skills,
			@ToolParam(required = false, description = WHOLE) List<Attack> attacks,
			@ToolParam(required = false) String gear,
			@ToolParam(required = false, description = WHY) String reason) {

		Wish toWish() {
			return new Words().text(Field.NAME, name).text(Field.ROLE, role).text(Field.GROUP, group == null ? null : group.toString())
					.text(Field.WANTS, wants).text(Field.FEARS, fears).text(Field.LOOK, look).text(Field.VOICE, voice).text(Field.HELLO, hello)
					.list(Field.ASK, ask, Line::topic, Line::say, Line::how).list(Field.PUSH, push, Line::topic, Line::say, Line::how)
					.text(Field.NEVER, never).list(Field.SHEET, sheet == null || sheet.isEmpty() ? null : List.copyOf(sheet.entrySet()), Map.Entry::getKey, Map.Entry::getValue)
					.list(Field.SKILLS, skills, Skill::name, Skill::level).list(Field.ATTACKS, attacks, Attack::name, Attack::effect)
					.text(Field.GEAR, gear).toWish(Subject.PERSON, id, readAs, reason);
		}
	}

	record Secret(@ToolParam(description = "The id of the secret, from read_story") String id,
			@ToolParam(description = AS_READ + "read_story") String readAs, String text,
			@ToolParam(required = false, description = WHY) String reason) {

		Wish toWish() {
			return new Words().text(Field.SECRET, text).toWish(Subject.SECRET, id, readAs, reason);
		}
	}

	record Session(@ToolParam(description = "The id of the session, from read_story") String id,
			@ToolParam(description = AS_READ + "read_session") String readAs,
			@ToolParam(required = false) String title,
			@ToolParam(required = false) String recap,
			@ToolParam(required = false) String opening,
			@ToolParam(required = false, description = WHOLE) List<Hour> timeline,
			@ToolParam(required = false, description = WHY) String reason) {

		Wish toWish() {
			return new Words().text(Field.SESSION_TITLE, title).text(Field.RECAP, recap).text(Field.OPENING, opening)
					.list(Field.TIMELINE, timeline, Hour::at, Hour::what).toWish(Subject.SESSION, id, readAs, reason);
		}
	}

	record Scene(@ToolParam(description = "The id of the scene, from read_session") String id,
			@ToolParam(description = AS_READ + "read_session") String readAs,
			@ToolParam(required = false) String name,
			@ToolParam(required = false) String place,
			@ToolParam(required = false) Mood mood,
			@ToolParam(required = false, description = Suggested.OUTSIDE + "It replaces the one there is, so repeat the season and the weather if they stay") Suggested.Outside atmosphere,
			@ToolParam(required = false, description = WHOLE + ". To correct one paragraph, a rewording is shorter") List<String> readAloud,
			@ToolParam(required = false, description = WHOLE) List<Detail> lookCloser,
			@ToolParam(required = false, description = WHOLE) List<Detail> notes,
			@ToolParam(required = false, description = WHOLE + ". The ids of people in the story, from read_story") List<String> people,
			@ToolParam(required = false, description = WHOLE + ". The ids of secrets in the story, from read_story") List<String> secrets,
			@ToolParam(required = false, description = WHOLE) List<String> moments,
			@ToolParam(required = false, description = "Only for a scene in which somebody fights") Fight fight,
			@ToolParam(required = false, description = WHY) String reason) {

		Wish toWish() {
			var words = new Words().text(Field.SCENE_NAME, name).text(Field.PLACE, place).text(Field.MOOD, mood == null ? null : mood.name())
					.atmosphere(atmosphere)
					.list(Field.READ_ALOUD, readAloud, Function.identity()).list(Field.LOOK_CLOSER, lookCloser, Detail::what, Detail::text)
					.list(Field.NOTES, notes, Detail::what, Detail::text).list(Field.SCENE_PEOPLE, people, Scene::asWritten)
					.list(Field.SCENE_SECRETS, secrets, Scene::asWritten).list(Field.MOMENTS, moments, Function.identity());
			if (fight != null) {
				fight.addTo(words);
			}
			return words.toWish(Subject.SCENE, id, readAs, reason);
		}

		private static String asWritten(String id) {
			return id.strip().toLowerCase();
		}
	}

	record Fight(@ToolParam(required = false) String name,
			@ToolParam(required = false) String begin,
			@ToolParam(required = false) String plan,
			@ToolParam(required = false) String twist,
			@ToolParam(required = false, description = WHOLE) List<Ending> endings) {

		void addTo(Words words) {
			words.text(Field.FIGHT_NAME, name).text(Field.FIGHT_BEGIN, begin).text(Field.FIGHT_PLAN, plan).text(Field.FIGHT_TWIST, twist)
					.list(Field.FIGHT_ENDINGS, endings, Ending::when, Ending::text);
		}
	}

	record Reworded(@ToolParam(description = "The id of what the words are in: a person, secret, session or scene, or the story") String id,
			@ToolParam(description = "The words as they are written now, exactly, from within one text. They must occur only once in it, so copy enough of them") String now,
			@ToolParam(description = "What should be there instead of them") String instead,
			@ToolParam(required = false, description = WHY) String reason) {

		Rewording toRewording() {
			return new Rewording(id, now, instead, reason);
		}
	}

	/** Collects what was given. What is null was left out, and stays as it is. */
	private static final class Words {

		private final Map<Field, Rows> given = new EnumMap<>(Field.class);

		Words text(Field field, String text) {
			if (text != null) {
				given.put(field, Rows.of(text));
			}
			return this;
		}

		Words atmosphere(Suggested.Outside atmosphere) {
			if (atmosphere != null) {
				given.put(Field.ATMOSPHERE, Rows.ofAtmosphere(atmosphere.toAtmosphere()));
			}
			return this;
		}

		@SafeVarargs
		final <T> Words list(Field field, List<T> items, Function<T, String>... cells) {
			if (items != null) {
				given.put(field, new Rows(each("The list", items, item -> Stream.of(cells).map(cell -> cell.apply(item)).map(Words::orEmpty).toList())));
			}
			return this;
		}

		Wish toWish(Subject subject, String id, String readAs, String reason) {
			return new Wish(subject, id, readAs, given, reason);
		}

		private static String orEmpty(String text) {
			return text == null ? "" : text;
		}
	}
}
