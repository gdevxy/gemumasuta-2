package ch.gdevxy.gemumasuta.suggestion.adapter.in.mcp;

import ch.gdevxy.gemumasuta.play.EveningView;
import ch.gdevxy.gemumasuta.play.EveningView.Cue;
import ch.gdevxy.gemumasuta.play.Evenings;
import ch.gdevxy.gemumasuta.ruleset.Battlefield;
import ch.gdevxy.gemumasuta.ruleset.GameKey;
import ch.gdevxy.gemumasuta.ruleset.GameSystem;
import ch.gdevxy.gemumasuta.ruleset.GameSystem.SheetSection;
import ch.gdevxy.gemumasuta.ruleset.HouseStyle;
import ch.gdevxy.gemumasuta.script.BattleMap;
import ch.gdevxy.gemumasuta.script.Hour;
import ch.gdevxy.gemumasuta.script.Mood;
import ch.gdevxy.gemumasuta.script.PieceKind;
import ch.gdevxy.gemumasuta.script.PieceState;
import ch.gdevxy.gemumasuta.script.Scripts;
import ch.gdevxy.gemumasuta.script.SessionCard;
import ch.gdevxy.gemumasuta.script.SessionId;
import ch.gdevxy.gemumasuta.script.SessionView;
import ch.gdevxy.gemumasuta.script.SessionView.SceneView;
import ch.gdevxy.gemumasuta.script.Thing;
import ch.gdevxy.gemumasuta.shared.Language;
import ch.gdevxy.gemumasuta.suggestion.application.Inbox;
import ch.gdevxy.gemumasuta.suggestion.application.Inbox.Card;
import ch.gdevxy.gemumasuta.suggestion.domain.Kind;
import ch.gdevxy.gemumasuta.suggestion.domain.Story;
import ch.gdevxy.gemumasuta.world.CampaignId;
import ch.gdevxy.gemumasuta.world.Track;
import ch.gdevxy.gemumasuta.world.WorldView.FactView;
import ch.gdevxy.gemumasuta.world.WorldView.PersonView;
import ch.gdevxy.gemumasuta.world.Worlds;
import com.fasterxml.jackson.annotation.JsonUnwrapped;
import io.modelcontextprotocol.server.McpStatelessServerFeatures.SyncToolSpecification;
import java.time.Instant;
import java.util.List;
import java.util.UUID;
import java.util.stream.Stream;
import lombok.RequiredArgsConstructor;
import org.springframework.ai.tool.annotation.ToolParam;
import org.springframework.stereotype.Component;

@Component
@RequiredArgsConstructor
class ReadingTools {

	private static final String LANGUAGE = """
			Write every text in the language of its story, from list_stories or read_story: names of roles, skills and gear, recaps and notes included. \
			A new story is in the usualLanguage from list_stories, unless the game master asks for another. \
			Where a language is null, write in the one the game master and their story use. \
			Names of people, places and companies stay as they are. For the terms of the rules, use the words that players of that language use at the table. \
			Values stay exactly as listed here, never translated: the keys of a sheet and the options of its fields, moods, times of day, seasons, weather, grounds, kinds, looks and states. \
			Dice, tests and damage keep the game's notation. \
			Speech inside a longer text stands in "..." or in « ... », never in other quotation marks.""";

	private static final String READ_AS = "\"readAs\" stands for the words you read. suggest_changes asks for it.";

	private final Answers answers;
	private final Worlds worlds;
	private final Scripts scripts;
	private final Evenings evenings;
	private final Inbox inbox;
	private final Games games;
	private final Links links;

	List<SyncToolSpecification> all() {
		return List.of(
				answers.reading("list_stories", "List stories",
						"All stories of the game master, newest first, with their game, language, premise and sessions. Start here to find ids. "
								+ "\"games\" are all games that a new story can be in. "
								+ "\"usualLanguage\" is what the game master usually plays in, and null when they never chose.",
						Nothing.class, (caller, _) -> stories(caller)),
				answers.reading("read_story", "Read a story",
						"Everything true in one story: its people with their sheets, its secrets and whether the players know them, the facts established so far, and its sessions. "
								+ READ_AS,
						StoryInput.class, this::story),
				answers.reading("read_session", "Read a session",
						"One session as written, with all its scenes, and what happened when it was played. \"played\" is null when it was not played yet. "
								+ READ_AS,
						SessionInput.class, this::session),
				answers.reading("how_to_write", "How to write for a game",
						"How texts must sound, the language to write in, the fields of a person's sheet, and what a map can hold. Read it before you suggest anything, corrections included.",
						GameInput.class, (_, input) -> Guide.of(games.called(input.game()))),
				answers.reading("list_waiting_suggestions", "List waiting suggestions",
						"What was suggested before and still waits for the game master to decide. Look here so that you do not suggest the same twice. "
								+ "\"names\" are the people and secrets a suggestion brings, which you can refer to when you add to it. "
								+ "\"changes\" counts what would become different in a story, and \"about\" says in what. They are not in the story before the game master keeps them.",
						Nothing.class, (caller, _) -> waiting(caller)));
	}

	private Stories stories(Caller caller) {
		return new Stories(caller.usualLanguage(), worlds.stories(caller.gm()).stream()
				.map(story -> new StoryLine(story.id(), story.title(), story.game(), story.language(), story.premise(), scripts.cards(caller.gm(), story.id())))
				.toList(), games.offered().stream().map(game -> new GameLine(game.key(), game.name())).toList());
	}

	private WholeStory story(Caller caller, StoryInput input) {
		var id = Ids.story(input.storyId());
		var world = worlds.view(caller.gm(), id);
		var known = evenings.learned(caller.gm(), id);
		var campaign = world.campaign();
		var read = Story.of(world);
		return new WholeStory(id, campaign.game(), campaign.language(), campaign.title(), campaign.premise(), campaign.tone(), campaign.players(), campaign.music(), read.readAs(id.value()),
				world.people().stream().map(person -> new Person(caller.books() ? person : person.withoutSource(), read.readAs(person.id()))).toList(),
				world.secrets().stream().map(secret -> new Secret(secret.id(), secret.text(), known.contains(secret.id()), read.readAs(secret.id()))).toList(),
				world.facts(), scripts.cards(caller.gm(), id));
	}

	private Session session(Caller caller, SessionInput input) {
		var id = Ids.session(input.sessionId());
		return new Session(Written.of(scripts.view(caller.gm(), id)), evenings.of(caller.gm(), id).map(evening -> Played.of(evening, caller.books())).orElse(null));
	}

	private Waiting waiting(Caller caller) {
		return new Waiting(inbox.cards(caller.gm()).stream().map(this::line).toList());
	}

	private WaitingLine line(Card card) {
		var summary = card.summary();
		return new WaitingLine(summary.id().value(), summary.kind(), summary.title(), summary.game(), card.language(), summary.campaign(), summary.from(),
				summary.at(), summary.names(), summary.scenes(), summary.changes(), summary.about(), links.to(summary.id()));
	}

	record Nothing() {
	}

	record StoryInput(@ToolParam(description = "The id of the story, from list_stories") String storyId) {
	}

	record SessionInput(@ToolParam(description = "The id of the session, from list_stories or read_story") String sessionId) {
	}

	record GameInput(@ToolParam(description = "The game of the story, by its key from list_stories") String game) {
	}

	record Stories(Language usualLanguage, List<StoryLine> stories, List<GameLine> games) {
	}

	record GameLine(GameKey key, String name) {
	}

	record StoryLine(CampaignId id, String title, GameKey game, Language language, String premise, List<SessionCard> sessions) {
	}

	record WholeStory(CampaignId id, GameKey game, Language language, String title, String premise, String tone, List<String> players, List<Track> music, String readAs,
			List<Person> people, List<Secret> secrets, List<FactView> facts, List<SessionCard> sessions) {
	}

	record Person(@JsonUnwrapped PersonView person, String readAs) {
	}

	record Secret(UUID id, String text, boolean playersKnow, String readAs) {
	}

	record Session(Written session, Played played) {
	}

	record Written(SessionId id, CampaignId campaignId, int number, String title, String recap, String opening, List<Hour> timeline, String readAs,
			List<Scene> scenes) {

		static Written of(SessionView session) {
			var read = Story.of(session);
			return new Written(session.id(), session.campaignId(), session.number(), session.title(), session.recap(), session.opening(), session.timeline(),
					read.readAs(session.id().value()), session.scenes().stream().map(scene -> new Scene(scene, read.readAs(scene.id()))).toList());
		}
	}

	record Scene(@JsonUnwrapped SceneView scene, String readAs) {
	}

	/** Without what was improvised but not kept, because that never happened. */
	record Played(List<UUID> scenesVisited, List<UUID> secretsPlayersKnow, List<String> log, List<Cue> improvised) {

		static Played of(EveningView evening, boolean books) {
			return new Played(evening.visited(), evening.learned(), evening.log(), evening.cues().stream().filter(Cue::kept).map(cue -> books ? cue : cue.withoutPages()).toList());
		}
	}

	record Waiting(List<WaitingLine> suggestions) {
	}

	record WaitingLine(UUID suggestionId, Kind kind, String title, GameKey game, Language language, CampaignId storyId, String from, Instant at,
			List<String> names, int scenes, int changes, List<String> about, String link) {
	}

	record Guide(GameKey game, String name, String style, String language, List<SheetSection> sheet, MapGuide map) {

		static Guide of(GameSystem game) {
			return new Guide(game.key(), game.name(), HouseStyle.of(game), LANGUAGE, game.sheet(), MapGuide.of(game.battlefield()));
		}
	}

	record MapGuide(String about, List<String> moods, List<String> grounds, List<ThingGuide> things) {

		static MapGuide of(Battlefield field) {
			var scenery = field.scenery();
			return new MapGuide(
				("One square is %s. A map is at most %d squares wide and %d high. The first square, at the top left, is 0, 0. "
						+ "Everything has to lie on the map. People stand on free squares, not inside things. Leave out the look or the state for a plain one.")
						.formatted(field.measure().inWords(), BattleMap.WIDEST, BattleMap.HIGHEST),
				scenery.moods().stream().map(mood -> Mood.valueOf(mood).explained()).toList(), scenery.grounds(), Stream.of(PieceKind.values()).map(kind -> new ThingGuide(kind,
						Thing.of(kind).stream().filter(thing -> scenery.things().contains(thing.name())).toList(), kind.states())).toList());
		}
	}

	record ThingGuide(PieceKind kind, List<Thing> looks, List<PieceState> states) {
	}
}
