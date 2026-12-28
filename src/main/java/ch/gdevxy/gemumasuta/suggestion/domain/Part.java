package ch.gdevxy.gemumasuta.suggestion.domain;

import ch.gdevxy.gemumasuta.script.Detail;
import ch.gdevxy.gemumasuta.script.Ending;
import ch.gdevxy.gemumasuta.script.Hour;
import ch.gdevxy.gemumasuta.script.Mood;
import ch.gdevxy.gemumasuta.script.Scripts.NewScene;
import ch.gdevxy.gemumasuta.script.SessionView.FightView;
import ch.gdevxy.gemumasuta.suggestion.domain.Contents.SessionHead;
import ch.gdevxy.gemumasuta.suggestion.domain.Contents.StoryHead;
import ch.gdevxy.gemumasuta.world.WorldView.Attack;
import ch.gdevxy.gemumasuta.world.WorldView.Line;
import ch.gdevxy.gemumasuta.world.WorldView.SecretView;
import ch.gdevxy.gemumasuta.world.WorldView.Skill;
import ch.gdevxy.gemumasuta.world.Worlds.NewPerson;
import java.util.Collections;
import java.util.EnumMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.function.Function;
import java.util.stream.Collectors;
import java.util.stream.Stream;

/**
 * One thing in a story, with its words by field, so that they can be compared and changed one by one.
 *
 * @param fight what stays of a scene's fight whatever is changed, null when nobody fights
 * @param version the one that was read, 0 for a secret
 */
public record Part(Target target, Map<Field, Rows> words, FightView fight, long version) {

	private static final int LENGTH_OF_MARK = 3;

	public Part {
		var byField = new EnumMap<Field, Rows>(Field.class);
		byField.putAll(words);
		words = Collections.unmodifiableMap(byField);
	}

	/** Tells later, field by field, which words somebody has read. An assistant hands it back with what it would change. */
	public String readAs() {
		return fields().map(this::mark).collect(Collectors.joining());
	}

	/** @return whether this field still says what it said then */
	boolean isStillReadAs(String readAs, Field field) {
		var from = fields().toList().indexOf(field) * LENGTH_OF_MARK;
		return readAs.startsWith(mark(field), from);
	}

	boolean canBeReadAs(String readAs) {
		return readAs.length() == fields().count() * LENGTH_OF_MARK;
	}

	private Stream<Field> fields() {
		return Stream.of(Field.values()).filter(field -> field.subject() == target.subject());
	}

	private String mark(Field field) {
		return Marks.of(field.inOrder(words.getOrDefault(field, Rows.NONE)), LENGTH_OF_MARK);
	}

	/** The same thing after a check tidied its words. */
	public Part with(StoryHead story) {
		return with(Map.of(Field.STORY_TITLE, Rows.of(story.title()), Field.PREMISE, Rows.of(story.premise()), Field.TONE, Rows.of(story.tone())));
	}

	public Part with(NewPerson person) {
		var words = new EnumMap<Field, Rows>(Field.class);
		words.put(Field.NAME, Rows.of(person.name()));
		words.put(Field.ROLE, Rows.of(person.role()));
		words.put(Field.GROUP, Rows.of(String.valueOf(person.group())));
		words.put(Field.HELLO, Rows.of(person.hello()));
		words.put(Field.LOOK, Rows.of(person.look()));
		words.put(Field.VOICE, Rows.of(person.voice()));
		words.put(Field.WANTS, Rows.of(person.wants()));
		words.put(Field.FEARS, Rows.of(person.fears()));
		words.put(Field.NEVER, Rows.of(person.never()));
		words.put(Field.ASK, rows(person.ask(), line -> List.of(line.topic(), line.say(), line.how())));
		words.put(Field.PUSH, rows(person.push(), line -> List.of(line.topic(), line.say(), line.how())));
		words.put(Field.SHEET, new Rows(person.sheet().entrySet().stream().map(value -> List.of(value.getKey(), value.getValue())).toList()));
		words.put(Field.SKILLS, rows(person.skills(), skill -> List.of(skill.name(), skill.level())));
		words.put(Field.ATTACKS, rows(person.attacks(), attack -> List.of(attack.name(), attack.effect())));
		words.put(Field.GEAR, Rows.of(person.gear()));
		return with(words);
	}

	public Part with(SecretView secret) {
		return with(Map.of(Field.SECRET, Rows.of(secret.text())));
	}

	public Part with(SessionHead session) {
		return with(Map.of(Field.SESSION_TITLE, Rows.of(session.title()), Field.RECAP, Rows.of(session.recap()), Field.OPENING, Rows.of(session.opening()),
				Field.TIMELINE, rows(session.timeline(), hour -> List.of(hour.at(), hour.what()))));
	}

	public Part with(NewScene scene) {
		var words = new EnumMap<Field, Rows>(Field.class);
		words.put(Field.SCENE_NAME, Rows.of(scene.name()));
		words.put(Field.PLACE, Rows.of(scene.place()));
		words.put(Field.MOOD, Rows.of(scene.mood().name()));
		words.put(Field.ATMOSPHERE, Rows.ofAtmosphere(scene.atmosphere()));
		words.put(Field.READ_ALOUD, Rows.ofEach(scene.readAloud()));
		words.put(Field.SCENE_PEOPLE, rows(scene.people(), id -> List.of(id.toString())));
		words.put(Field.LOOK_CLOSER, rows(scene.lookCloser(), detail -> List.of(detail.what(), detail.text())));
		words.put(Field.NOTES, rows(scene.notes(), detail -> List.of(detail.what(), detail.text())));
		words.put(Field.MOMENTS, Rows.ofEach(scene.moments()));
		words.put(Field.SCENE_SECRETS, rows(scene.secrets(), id -> List.of(id.toString())));
		var fight = scene.fight();
		if (fight != null) {
			words.put(Field.FIGHT_NAME, Rows.of(fight.name()));
			words.put(Field.FIGHT_BEGIN, Rows.of(fight.begin()));
			words.put(Field.FIGHT_PLAN, Rows.of(fight.plan()));
			words.put(Field.FIGHT_TWIST, Rows.of(fight.twist()));
			words.put(Field.FIGHT_ENDINGS, rows(fight.endings(), ending -> List.of(ending.when(), ending.text())));
		}
		return with(words);
	}

	Part with(Map<Field, Rows> other) {
		var changed = new EnumMap<Field, Rows>(Field.class);
		changed.putAll(words);
		changed.putAll(other);
		return new Part(target, changed, fight, version);
	}

	public StoryHead toStory() {
		return new StoryHead(text(Field.STORY_TITLE), text(Field.PREMISE), text(Field.TONE));
	}

	public NewPerson toPerson() {
		return new NewPerson(target.id(), text(Field.NAME), text(Field.ROLE), Boolean.parseBoolean(text(Field.GROUP)), text(Field.WANTS),
				text(Field.FEARS), text(Field.LOOK), text(Field.VOICE), text(Field.HELLO), lines(Field.ASK), lines(Field.PUSH), text(Field.NEVER),
				words.get(Field.SHEET).all().stream().collect(Collectors.toMap(List::getFirst, List::getLast)),
				each(Field.SKILLS, row -> new Skill(row.getFirst(), row.getLast())),
				each(Field.ATTACKS, row -> new Attack(row.getFirst(), row.getLast())), text(Field.GEAR));
	}

	public SecretView toSecret() {
		return new SecretView(target.id(), text(Field.SECRET));
	}

	public SessionHead toSession() {
		return new SessionHead(text(Field.SESSION_TITLE), text(Field.RECAP), text(Field.OPENING),
				each(Field.TIMELINE, row -> new Hour(row.getFirst(), row.getLast())));
	}

	public NewScene toScene() {
		return new NewScene(text(Field.SCENE_NAME), text(Field.PLACE), Mood.valueOf(text(Field.MOOD)), words.get(Field.ATMOSPHERE).atmosphere(),
				words.get(Field.READ_ALOUD).texts(), details(Field.LOOK_CLOSER), details(Field.NOTES), ids(Field.SCENE_PEOPLE),
				ids(Field.SCENE_SECRETS), words.get(Field.MOMENTS).texts(),
				fight == null ? null : new FightView(text(Field.FIGHT_NAME), text(Field.FIGHT_BEGIN), text(Field.FIGHT_PLAN), text(Field.FIGHT_TWIST),
						each(Field.FIGHT_ENDINGS, row -> new Ending(row.getFirst(), row.getLast())), fight.map(), fight.foes(), fight.playerSpots()));
	}

	private String text(Field field) {
		return words.get(field).text();
	}

	private List<Line> lines(Field field) {
		return each(field, row -> new Line(row.get(0), row.get(1), row.get(2)));
	}

	private List<Detail> details(Field field) {
		return each(field, row -> new Detail(row.getFirst(), row.getLast()));
	}

	private List<UUID> ids(Field field) {
		return each(field, row -> UUID.fromString(row.getFirst()));
	}

	private <T> List<T> each(Field field, Function<List<String>, T> conversion) {
		return words.get(field).all().stream().map(conversion).toList();
	}

	private static <T> Rows rows(List<T> items, Function<T, List<String>> conversion) {
		return new Rows(items.stream().map(conversion).toList());
	}
}
