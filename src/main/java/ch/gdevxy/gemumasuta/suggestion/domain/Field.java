package ch.gdevxy.gemumasuta.suggestion.domain;

import java.util.Comparator;
import java.util.List;
import java.util.Set;

/** Everything a change can reach, in the order in which it is shown. Whatever is missing here stays the game master's alone. */
public enum Field {

	STORY_TITLE(Subject.STORY, Shape.TEXT, "title"),
	PREMISE(Subject.STORY, Shape.TEXT, "premise"),
	TONE(Subject.STORY, Shape.TEXT, "tone"),

	NAME(Subject.PERSON, Shape.TEXT, "name"),
	ROLE(Subject.PERSON, Shape.TEXT, "role"),
	GROUP(Subject.PERSON, Shape.CHOICE, "group"),
	HELLO(Subject.PERSON, Shape.TEXT, "hello"),
	LOOK(Subject.PERSON, Shape.TEXT, "look"),
	VOICE(Subject.PERSON, Shape.TEXT, "voice"),
	WANTS(Subject.PERSON, Shape.TEXT, "wants"),
	FEARS(Subject.PERSON, Shape.TEXT, "fears"),
	NEVER(Subject.PERSON, Shape.TEXT, "never"),
	ASK(Subject.PERSON, Shape.LIST, "ask"),
	PUSH(Subject.PERSON, Shape.LIST, "push"),
	SHEET(Subject.PERSON, Shape.VALUES, "sheet"),
	SKILLS(Subject.PERSON, Shape.LIST, "skills"),
	ATTACKS(Subject.PERSON, Shape.LIST, "attacks"),
	GEAR(Subject.PERSON, Shape.TEXT, "gear"),

	SECRET(Subject.SECRET, Shape.TEXT, "text"),

	SESSION_TITLE(Subject.SESSION, Shape.TEXT, "title"),
	RECAP(Subject.SESSION, Shape.TEXT, "recap"),
	OPENING(Subject.SESSION, Shape.TEXT, "opening"),
	TIMELINE(Subject.SESSION, Shape.LIST, "timeline"),

	SCENE_NAME(Subject.SCENE, Shape.TEXT, "name"),
	PLACE(Subject.SCENE, Shape.TEXT, "place"),
	MOOD(Subject.SCENE, Shape.CHOICE, "mood"),
	ATMOSPHERE(Subject.SCENE, Shape.CHOICE, "atmosphere"),
	READ_ALOUD(Subject.SCENE, Shape.LIST, "readAloud"),
	SCENE_PEOPLE(Subject.SCENE, Shape.REFERENCES, "people"),
	LOOK_CLOSER(Subject.SCENE, Shape.LIST, "lookCloser"),
	NOTES(Subject.SCENE, Shape.LIST, "notes"),
	MOMENTS(Subject.SCENE, Shape.LIST, "moments"),
	SCENE_SECRETS(Subject.SCENE, Shape.REFERENCES, "secrets"),
	FIGHT_NAME(Subject.SCENE, Shape.TEXT, "fight.name"),
	FIGHT_BEGIN(Subject.SCENE, Shape.TEXT, "fight.begin"),
	FIGHT_PLAN(Subject.SCENE, Shape.TEXT, "fight.plan"),
	FIGHT_TWIST(Subject.SCENE, Shape.TEXT, "fight.twist"),
	FIGHT_ENDINGS(Subject.SCENE, Shape.LIST, "fight.endings");

	/** VALUES are found by their key and REFERENCES are ids. The order of both means nothing. */
	enum Shape { TEXT, CHOICE, LIST, VALUES, REFERENCES }

	private final Subject subject;
	private final Shape shape;
	private final String called;

	Field(Subject subject, Shape shape, String called) {
		this.subject = subject;
		this.shape = shape;
		this.called = called;
	}

	Subject subject() {
		return subject;
	}

	Shape shape() {
		return shape;
	}

	/** What an assistant knows it as. */
	String called() {
		return called;
	}

	boolean hasSentences() {
		return shape == Shape.TEXT || shape == Shape.LIST;
	}

	/** The rows in the same order whenever the order means nothing. */
	List<List<String>> inOrder(Rows words) {
		return switch (shape) {
			case TEXT, CHOICE, LIST -> words.all();
			case VALUES, REFERENCES -> words.all().stream().sorted(Comparator.comparing(List::getFirst)).toList();
		};
	}

	boolean same(Rows one, Rows other) {
		return switch (shape) {
			case TEXT, CHOICE, LIST -> one.equals(other);
			case VALUES, REFERENCES -> Set.copyOf(one.all()).equals(Set.copyOf(other.all()));
		};
	}
}
