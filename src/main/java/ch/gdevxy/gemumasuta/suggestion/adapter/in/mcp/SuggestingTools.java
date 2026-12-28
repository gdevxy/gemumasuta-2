package ch.gdevxy.gemumasuta.suggestion.adapter.in.mcp;

import static ch.gdevxy.gemumasuta.suggestion.adapter.in.mcp.Suggested.each;

import ch.gdevxy.gemumasuta.script.Hour;
import ch.gdevxy.gemumasuta.shared.Language;
import ch.gdevxy.gemumasuta.suggestion.application.Arrival;
import ch.gdevxy.gemumasuta.suggestion.domain.Contents.SessionHead;
import ch.gdevxy.gemumasuta.suggestion.domain.Contents.StoryHead;
import ch.gdevxy.gemumasuta.suggestion.domain.Parcel;
import ch.gdevxy.gemumasuta.suggestion.domain.Review;
import ch.gdevxy.gemumasuta.suggestion.domain.Suggestion;
import ch.gdevxy.gemumasuta.suggestion.domain.Wish;
import io.modelcontextprotocol.server.McpStatelessServerFeatures.SyncToolSpecification;
import java.util.List;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Stream;
import lombok.RequiredArgsConstructor;
import org.springframework.ai.tool.annotation.ToolParam;
import org.springframework.stereotype.Component;

@Component
@RequiredArgsConstructor
class SuggestingTools {

	private static final String WAITS = " It waits in Gemumasuta until the game master keeps it there. Give them the link in the answer.";
	private static final String ITS_LANGUAGE = " Write it in the language of its story, which list_stories and read_story give.";
	private static final String NO_IDS = " People, secrets and scenes you suggest get their ids from Gemumasuta, so leave ids out and refer to them by name.";

	private final Answers answers;
	private final Arrival arrival;
	private final Games games;
	private final Links links;

	List<SyncToolSpecification> all() {
		return List.of(
				answers.suggesting("suggest_changes", "Suggest changes",
						"Correct or improve what a story already has: use this for every correction, instead of telling the game master what to retype or suggesting the same thing anew. "
								+ "Read it first with read_story and read_session, which give the ids, the words as they are now, and \"readAs\". Send back the \"readAs\" of everything you change: "
								+ "it says which words you read, so what the game master wrote in the meantime is not replaced unnoticed. "
								+ "Put a whole review into one call, because the game master sees all of it together, word by word, and keeps it with one click or leaves some of it out. "
								+ "Give only what becomes different, and leave out everything that stays. An empty text empties it. "
								+ "To correct a few words inside a longer text, use a rewording, which needs no \"readAs\". "
								+ "It reaches the story itself, people, secrets, sessions and scenes, and the words of a fight. "
								+ "It cannot change maps, opponents, pictures or what was played, and it cannot add or remove people, secrets, sessions or scenes. "
								+ "New ones have tools of their own." + ITS_LANGUAGE + WAITS,
						ChangesInput.class, this::changes),
				answers.suggesting("suggest_story", "Suggest a story",
						"Suggest a new story with its first session, written in the language the game master plays in. "
								+ "Add its scenes, and more people and secrets, with add_to_suggestion." + NO_IDS + WAITS,
						StoryInput.class, this::story),
				answers.suggesting("suggest_session", "Suggest a session",
						"Suggest a new session for an existing story. Add its scenes with add_to_suggestion. To change one that exists, use suggest_changes." + ITS_LANGUAGE + NO_IDS + WAITS,
						SessionInput.class, this::session),
				answers.suggesting("suggest_scene", "Suggest a scene",
						"Suggest one new scene for an existing session, with the new people and secrets it needs. To change one that exists, use suggest_changes." + ITS_LANGUAGE + NO_IDS + WAITS,
						SceneInput.class, this::scene),
				answers.suggesting("suggest_person", "Suggest a person",
						"Suggest one new person for an existing story, with the new secrets they bring. To change somebody who exists, use suggest_changes." + ITS_LANGUAGE + NO_IDS + WAITS,
						PersonInput.class, this::person),
				answers.suggesting("add_to_suggestion", "Add to a suggestion",
						"Add people, secrets or scenes to a story or session you suggested, while it still waits. "
								+ "Scenes can refer to everything the suggestion already brings. Nothing already in the suggestion can be changed. Keep to the language it is written in." + NO_IDS,
						AdditionInput.class, this::add));
	}

	private Receipt story(Caller caller, StoryInput input) {
		return receipt(arrival.story(caller.gm(), caller.assistant(), games.called(input.game()).key(), language(input.language()), caller.usualLanguage(),
				parcel(new StoryHead(input.title(), input.premise(), input.tone()), input.people(), input.secrets(), input.session().toHead(), null)));
	}

	/** Some assistants send an empty text for what they leave out. */
	private static Language language(String code) {
		return code == null || code.isBlank() ? null : Language.of(code.strip());
	}

	private Receipt session(Caller caller, SessionInput input) {
		var head = new SessionHead(input.title(), input.recap(), input.opening(), input.timeline());
		return receipt(arrival.session(caller.gm(), caller.assistant(), Ids.story(input.storyId()),
				parcel(null, input.people(), input.secrets(), head, null)));
	}

	private Receipt scene(Caller caller, SceneInput input) {
		return receipt(arrival.scene(caller.gm(), caller.assistant(), Ids.session(input.sessionId()),
				parcel(null, input.people(), input.secrets(), null, List.of(input.scene()))));
	}

	private Receipt person(Caller caller, PersonInput input) {
		return receipt(arrival.person(caller.gm(), caller.assistant(), Ids.story(input.storyId()),
				parcel(null, List.of(input.person()), input.secrets(), null, null)));
	}

	private Receipt changes(Caller caller, ChangesInput input) {
		var wishes = Stream.of(
				input.story() == null ? Stream.<Wish>empty() : Stream.of(input.story().toWish(input.storyId())),
				each("People", input.people(), Changed.Person::toWish).stream(),
				each("Secrets", input.secrets(), Changed.Secret::toWish).stream(),
				each("Sessions", input.sessions(), Changed.Session::toWish).stream(),
				each("Scenes", input.scenes(), Changed.Scene::toWish).stream()).flatMap(some -> some).toList();
		return receipt(arrival.changes(caller.gm(), caller.assistant(), Ids.story(input.storyId()),
				new Review(wishes, each("Rewordings", input.rewordings(), Changed.Reworded::toRewording))));
	}

	private Receipt add(Caller caller, AdditionInput input) {
		return receipt(arrival.add(caller.gm(), Ids.suggestion(input.suggestionId()),
				parcel(null, input.people(), input.secrets(), null, input.scenes())));
	}

	private Receipt receipt(Suggestion suggestion) {
		return new Receipt(suggestion.id().value(), links.to(suggestion.id()), suggestion.title(), suggestion.names().keySet(),
				suggestion.contents().scenes().size());
	}

	private static Parcel parcel(StoryHead story, List<Suggested.Person> people, List<Suggested.Secret> secrets, SessionHead session,
			List<Suggested.Scene> scenes) {
		return new Parcel(story, each("People", people, Suggested.Person::toNamed), each("Secrets", secrets, Suggested.Secret::toNamed), session,
				each("Scenes", scenes, Suggested.Scene::toParcel));
	}

	record StoryInput(
			@ToolParam(description = "One of the games that list_stories and how_to_write know, such as shadowrun-6e, paranoia-perfect, fifth-edition or draw-steel") String game,
			@ToolParam(required = false, description = "The code of the language you write it in: " + Suggested.LANGUAGES
					+ ". Leave it out for the usualLanguage from list_stories") String language,
			String title,
			@ToolParam(description = "What the story is about, for the game master") String premise,
			@ToolParam(description = "How it should feel") String tone,
			@ToolParam(required = false) List<Suggested.Person> people,
			@ToolParam(required = false) List<Suggested.Secret> secrets,
			@ToolParam(description = "The first session, without its scenes") Suggested.Session session) {
	}

	record SessionInput(@ToolParam(description = "The id of the story, from list_stories") String storyId, String title,
			@ToolParam(description = "What happened before, read aloud") String recap,
			@ToolParam(description = "The first words of the session, read aloud") String opening,
			@ToolParam(description = "What happens at which time if the players do nothing") List<Hour> timeline,
			@ToolParam(required = false, description = "Only new people") List<Suggested.Person> people,
			@ToolParam(required = false, description = "Only new secrets") List<Suggested.Secret> secrets) {
	}

	record SceneInput(@ToolParam(description = "The id of the session, from list_stories or read_story") String sessionId, Suggested.Scene scene,
			@ToolParam(required = false, description = "Only new people. Put their names into the scene too") List<Suggested.Person> people,
			@ToolParam(required = false, description = "Only new secrets. Put their names into the scene too") List<Suggested.Secret> secrets) {
	}

	record PersonInput(@ToolParam(description = "The id of the story, from list_stories") String storyId, Suggested.Person person,
			@ToolParam(required = false, description = "Only new secrets") List<Suggested.Secret> secrets) {
	}

	record AdditionInput(@ToolParam(description = "The suggestionId from the answer to suggest_story or suggest_session") String suggestionId,
			@ToolParam(required = false) List<Suggested.Person> people,
			@ToolParam(required = false) List<Suggested.Secret> secrets,
			@ToolParam(required = false) List<Suggested.Scene> scenes) {
	}

	record ChangesInput(@ToolParam(description = "The id of the story, from list_stories") String storyId,
			@ToolParam(required = false, description = "What is said about the story as a whole") Changed.Story story,
			@ToolParam(required = false) List<Changed.Person> people,
			@ToolParam(required = false) List<Changed.Secret> secrets,
			@ToolParam(required = false, description = "What is written before the scenes") List<Changed.Session> sessions,
			@ToolParam(required = false, description = "Scenes of any session of the story") List<Changed.Scene> scenes,
			@ToolParam(required = false, description = "Corrections inside longer texts, as many as you like, also several in one text") List<Changed.Reworded> rewordings) {
	}

	/** @param names what scenes may refer to when more is added */
	record Receipt(UUID suggestionId, String link, String title, Set<String> names, int scenes) {
	}
}
