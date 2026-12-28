package ch.gdevxy.gemumasuta.suggestion.adapter.in.mcp;

import ch.gdevxy.gemumasuta.script.Atmosphere;
import ch.gdevxy.gemumasuta.script.BattleMap;
import ch.gdevxy.gemumasuta.script.DayTime;
import ch.gdevxy.gemumasuta.script.Detail;
import ch.gdevxy.gemumasuta.script.Ending;
import ch.gdevxy.gemumasuta.script.Foe;
import ch.gdevxy.gemumasuta.script.Ground;
import ch.gdevxy.gemumasuta.script.Hour;
import ch.gdevxy.gemumasuta.script.Mood;
import ch.gdevxy.gemumasuta.script.Piece;
import ch.gdevxy.gemumasuta.script.PieceKind;
import ch.gdevxy.gemumasuta.script.PieceState;
import ch.gdevxy.gemumasuta.script.Room;
import ch.gdevxy.gemumasuta.script.Scripts.NewScene;
import ch.gdevxy.gemumasuta.script.Season;
import ch.gdevxy.gemumasuta.script.SessionView.FightView;
import ch.gdevxy.gemumasuta.script.Spot;
import ch.gdevxy.gemumasuta.script.Thing;
import ch.gdevxy.gemumasuta.script.Weather;
import ch.gdevxy.gemumasuta.shared.Inputs;
import ch.gdevxy.gemumasuta.suggestion.domain.Contents.SessionHead;
import ch.gdevxy.gemumasuta.suggestion.domain.Named;
import ch.gdevxy.gemumasuta.suggestion.domain.SceneParcel;
import ch.gdevxy.gemumasuta.world.WorldView.Attack;
import ch.gdevxy.gemumasuta.world.WorldView.Line;
import ch.gdevxy.gemumasuta.world.WorldView.Skill;
import ch.gdevxy.gemumasuta.world.Worlds.NewPerson;
import java.util.List;
import java.util.Map;
import java.util.function.Function;
import org.springframework.ai.tool.annotation.ToolParam;

/** The form in which an assistant writes what it suggests. The descriptions are read by the assistant. */
final class Suggested {

	static final String LANGUAGES = "en, fr, de, it, es, pt or nl";

	static final String OUTSIDE = "What it is like outside at that moment. ";

	private static final String REFERENCES = "Each is the id of an existing one from read_story, or the name of one that this suggestion brings";

	private static final int MOST = 1000;

	private Suggested() {
	}

	record Person(
			@ToolParam(description = "Also how scenes in this suggestion refer to them, so no two may share a name") String name,
			@ToolParam(description = "Who they are, in a few words") String role,
			@ToolParam(required = false, description = "True for a kind of person met several at a time, such as a guard") Boolean group,
			String wants,
			String fears,
			String look,
			@ToolParam(description = "How they sound") String voice,
			@ToolParam(description = "Their first words, read aloud") String hello,
			@ToolParam(description = "Exact words for what players may ask about") List<Line> ask,
			@ToolParam(description = "Exact words for when it gets serious") List<Line> push,
			@ToolParam(description = "What they never say") String never,
			@ToolParam(description = "Values by the key of the field, from how_to_write. Leave out what you do not know") Map<String, String> sheet,
			@ToolParam(required = false) List<Skill> skills,
			@ToolParam(required = false) List<Attack> attacks,
			@ToolParam(required = false) String gear) {

		Named<NewPerson> toNamed() {
			return new Named<>(name, new NewPerson(null, name, role, Boolean.TRUE.equals(group), wants, fears, look, voice, hello, ask, push, never,
					sheet, skills, attacks, gear));
		}
	}

	record Secret(
			@ToolParam(description = "A short name, by which scenes in this suggestion refer to it. The game master does not see it") String name,
			String text) {

		Named<String> toNamed() {
			return new Named<>(name, text);
		}
	}

	record Session(String title,
			@ToolParam(description = "What happened before, read aloud. Empty for the first session") String recap,
			@ToolParam(description = "The first words of the session, read aloud") String opening,
			@ToolParam(description = "What happens at which time if the players do nothing") List<Hour> timeline) {

		SessionHead toHead() {
			return new SessionHead(title, recap, opening, timeline);
		}
	}

	record Scene(String name, String place, Mood mood,
			@ToolParam(required = false, description = OUTSIDE + "Leave it out when the story does not say what time of day it is") Outside atmosphere,
			@ToolParam(description = "Paragraphs, read aloud one by one") List<String> readAloud,
			@ToolParam(description = "What players notice when they look closer") List<Detail> lookCloser,
			@ToolParam(required = false, description = "For the game master alone, such as tests and tactics") List<Detail> notes,
			@ToolParam(required = false, description = "Who is there. " + REFERENCES) List<String> people,
			@ToolParam(required = false, description = "Secrets that can come out here. " + REFERENCES) List<String> secrets,
			@ToolParam(description = "Small things that can happen at any time, to be read aloud") List<String> moments,
			@ToolParam(required = false, description = "Leave it out when nobody fights here") Fight fight) {

		SceneParcel toParcel() {
			return new SceneParcel(new NewScene(name, place, mood, atmosphere == null ? null : atmosphere.toAtmosphere(), readAloud, lookCloser, notes, null, null, moments, fight == null ? null : fight.toView()),
					people, secrets, fight == null ? null : each("Opponents", fight.opponents(), Opponent::who));
		}
	}

	record Outside(DayTime time,
			@ToolParam(required = false, description = "Leave it out when the story does not say") Season season,
			@ToolParam(required = false, description = "Leave it out when the story does not say") Weather weather) {

		Atmosphere toAtmosphere() {
			return new Atmosphere(time, season, weather);
		}
	}

	record Fight(String name,
			@ToolParam(description = "How it starts, read aloud") String begin,
			@ToolParam(description = "How the opponents fight, for the game master") String plan,
			@ToolParam(description = "What changes halfway") String twist,
			List<Ending> endings,
			Battleground map,
			List<Opponent> opponents,
			@ToolParam(description = "Free squares where the players start, one for each") List<Spot> playerSpots) {

		FightView toView() {
			return new FightView(name, begin, plan, twist, endings, map.toMap(), each("Opponents", opponents, Opponent::toFoe), playerSpots);
		}
	}

	record Opponent(@ToolParam(description = "The person who fights. " + REFERENCES) String who,
			@ToolParam(description = "What to call them in the fight, such as Guard 2") String name, int x, int y) {

		Foe toFoe() {
			return new Foe(null, name, x, y);
		}
	}

	record Battleground(int width, int height, Ground ground,
			@ToolParam(description = "Walls, cover, vehicles, doors, water and lights. See how_to_write") List<MapThing> things,
			@ToolParam(required = false, description = "Floors of their own, without walls around them") List<MapRoom> rooms) {

		BattleMap toMap() {
			return new BattleMap(width, height, ground, each("Things on the map", things, MapThing::toPiece),
					each("Rooms on the map", rooms, MapRoom::toRoom), null);
		}
	}

	record MapThing(PieceKind kind,
			@ToolParam(required = false, description = "Must belong to the kind. See how_to_write") Thing look,
			int x, int y, int w, int h,
			@ToolParam(required = false, description = "Must be possible for the kind. See how_to_write. ABSENT things only arrive later") PieceState state,
			@ToolParam(required = false, description = "For the game master alone") String note) {

		Piece toPiece() {
			return new Piece(kind, look, x, y, w, h, state, note, null);
		}
	}

	record MapRoom(@ToolParam(required = false, description = "For the game master alone") String name, int x, int y, int w, int h, Ground ground,
			@ToolParam(required = false, description = "Players see darkness instead of what is inside") Boolean unexplored,
			@ToolParam(required = false, description = "Higher than what surrounds it") Boolean raised) {

		Room toRoom() {
			return new Room(name, x, y, w, h, ground, Boolean.TRUE.equals(unexplored), Boolean.TRUE.equals(raised));
		}
	}

	static <T, R> List<R> each(String what, List<T> items, Function<T, R> change) {
		return Inputs.list(what, items, MOST).stream().map(change).toList();
	}
}
