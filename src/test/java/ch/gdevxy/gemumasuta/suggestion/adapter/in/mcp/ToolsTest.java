package ch.gdevxy.gemumasuta.suggestion.adapter.in.mcp;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.tuple;
import static org.awaitility.Awaitility.await;

import ch.gdevxy.gemumasuta.TestDatabase;
import ch.gdevxy.gemumasuta.bookshelf.Bookshelf.Place;
import ch.gdevxy.gemumasuta.bookshelf.OpenBooks;
import ch.gdevxy.gemumasuta.play.EveningView;
import ch.gdevxy.gemumasuta.play.application.EveningService;
import ch.gdevxy.gemumasuta.play.domain.Find;
import ch.gdevxy.gemumasuta.play.domain.Improvisation;
import ch.gdevxy.gemumasuta.ruleset.GameKeys;
import ch.gdevxy.gemumasuta.ruleset.adapter.out.resource.RealGames;
import ch.gdevxy.gemumasuta.script.Atmosphere;
import ch.gdevxy.gemumasuta.script.DayTime;
import ch.gdevxy.gemumasuta.script.Mood;
import ch.gdevxy.gemumasuta.script.Scripts;
import ch.gdevxy.gemumasuta.script.Scripts.NewScene;
import ch.gdevxy.gemumasuta.script.Scripts.NewSession;
import ch.gdevxy.gemumasuta.script.Season;
import ch.gdevxy.gemumasuta.script.SessionId;
import ch.gdevxy.gemumasuta.script.Weather;
import ch.gdevxy.gemumasuta.shared.GmId;
import ch.gdevxy.gemumasuta.shared.Language;
import ch.gdevxy.gemumasuta.suggestion.application.Inbox;
import ch.gdevxy.gemumasuta.suggestion.application.Keeping;
import ch.gdevxy.gemumasuta.suggestion.domain.Field;
import ch.gdevxy.gemumasuta.suggestion.domain.Standing;
import ch.gdevxy.gemumasuta.suggestion.domain.Standing.State;
import ch.gdevxy.gemumasuta.suggestion.domain.Suggestion;
import ch.gdevxy.gemumasuta.suggestion.domain.SuggestionId;
import ch.gdevxy.gemumasuta.suggestion.domain.Suggestions;
import ch.gdevxy.gemumasuta.world.CampaignId;
import ch.gdevxy.gemumasuta.world.WorldView.Origin;
import ch.gdevxy.gemumasuta.world.WorldView.SecretView;
import ch.gdevxy.gemumasuta.world.Worlds;
import ch.gdevxy.gemumasuta.world.Worlds.NewPerson;
import ch.gdevxy.gemumasuta.world.Worlds.NewWorld;
import ch.gdevxy.gemumasuta.world.application.PeopleService;
import ch.gdevxy.gemumasuta.world.domain.Profile;
import com.jayway.jsonpath.JsonPath;
import io.modelcontextprotocol.client.McpClient;
import io.modelcontextprotocol.client.McpSyncClient;
import io.modelcontextprotocol.client.transport.HttpClientStreamableHttpTransport;
import io.modelcontextprotocol.spec.McpSchema.CallToolRequest;
import io.modelcontextprotocol.spec.McpSchema.CallToolResult;
import io.modelcontextprotocol.spec.McpSchema.TextContent;
import io.modelcontextprotocol.spec.McpSchema.Tool;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpRequest.BodyPublishers;
import java.net.http.HttpResponse;
import java.net.http.HttpResponse.BodyHandlers;
import java.util.ArrayList;
import java.util.Collections;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.Executors;
import java.util.stream.Stream;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.TestInstance;
import org.junit.jupiter.api.extension.ExtendWith;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.junit.jupiter.params.provider.ValueSource;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest.WebEnvironment;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.boot.test.system.CapturedOutput;
import org.springframework.boot.test.system.OutputCaptureExtension;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Import;
import org.springframework.core.Ordered;
import org.springframework.core.annotation.Order;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.modulith.test.ApplicationModuleTest;
import org.springframework.modulith.test.ApplicationModuleTest.BootstrapMode;
import org.springframework.security.authentication.TestingAuthenticationToken;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.core.authority.AuthorityUtils;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.core.context.SecurityContextImpl;
import org.springframework.security.oauth2.core.DefaultOAuth2AuthenticatedPrincipal;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.access.intercept.AuthorizationFilter;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.transaction.support.TransactionTemplate;
import org.springframework.web.filter.OncePerRequestFilter;
import tools.jackson.databind.json.JsonMapper;

/** Over HTTP with a real client, because who is calling has to arrive in a tool through the transport. */
@ApplicationModuleTest(mode = BootstrapMode.ALL_DEPENDENCIES, webEnvironment = WebEnvironment.RANDOM_PORT)
@Import({TestDatabase.class, ToolsTest.Door.class, OpenBooks.class})
@ActiveProfiles("test")
@TestInstance(TestInstance.Lifecycle.PER_METHOD)
@ExtendWith(OutputCaptureExtension.class)
class ToolsTest {

	private static final Map<String, Object> SESSION = Map.of("title", "The Long Night", "recap", "", "opening", "It rains.",
			"timeline", List.of(Map.of("at", "22:00", "what", "The ship leaves")));

	private static final String PING = """
			{"jsonrpc": "2.0", "id": 1, "method": "ping"}""";

	private final GmId gm = new GmId(UUID.randomUUID());
	private final GmId stranger = new GmId(UUID.randomUUID());
	private final List<McpSyncClient> clients = new ArrayList<>();
	private final UUID ann = UUID.randomUUID();
	private final UUID ship = UUID.randomUUID();
	private final UUID debt = UUID.randomUUID();

	@LocalServerPort
	private int port;
	@Autowired
	private Worlds worlds;
	@Autowired
	private Scripts scripts;
	@Autowired
	private EveningService evenings;
	@Autowired
	private Inbox inbox;
	@Autowired
	private Keeping keeping;
	@Autowired
	private Suggestions suggestions;
	@Autowired
	private TransactionTemplate transaction;
	@Autowired
	private JdbcClient jdbc;
	@Autowired
	private OpenBooks books;
	@Autowired
	private PeopleService people;

	private CampaignId story;
	private SessionId session;
	private UUID pier;
	private McpSyncClient claude;
	private McpSyncClient librarian;

	@BeforeEach
	void a_story_that_is_being_played() {
		story = worlds.create(gm, new NewWorld(GameKeys.SHADOWRUN, null, "Wet Neon", "A quiet job", "Tired", List.of("Bo"), List.of(person(ann, "Ann")),
				List.of(new SecretView(ship, "The ship is empty."), new SecretView(debt, "Ann owes money."))));
		worlds.remember(gm, story, "The bar burned down.", Origin.INVENTED);
		var written = scripts.create(gm, new NewSession(story, "Friday", "", "It rains.", List.of(), List.of(written("The pier"))));
		session = written.id();
		pier = written.scenes().getFirst().id();
		claude = client(gm, "Claude");
		librarian = client(gm, "Claude", true);
	}

	@AfterEach
	void hang_up() {
		clients.forEach(McpSyncClient::close);
	}

	@Test
	void no_tool_can_change_or_remove() {
		var tools = claude.listTools().tools();

		assertThat(tools).extracting(Tool::name).containsExactlyInAnyOrder("list_stories", "read_story", "read_session", "how_to_write", "search_books", "read_book_page",
				"list_waiting_suggestions", "suggest_story", "suggest_session", "suggest_scene", "suggest_person", "suggest_changes", "add_to_suggestion");
		assertThat(tools).allSatisfy(tool -> {
			var reads = !tool.name().startsWith("suggest_") && !tool.name().startsWith("add_");
			assertThat(tool.annotations().readOnlyHint()).as(tool.name()).isEqualTo(reads);
			assertThat(tool.annotations().destructiveHint()).as(tool.name()).isFalse();
			assertThat(tool.annotations().openWorldHint()).as(tool.name()).isFalse();
			assertThat(tool.title()).isNotBlank();
			assertThat(tool.description()).isNotBlank();
			assertThat(tool.inputSchema()).containsEntry("type", "object");
		});
		assertThat(claude.getServerCapabilities().resources()).isNull();
		assertThat(claude.getServerCapabilities().prompts()).isNull();
		assertThat(claude.getServerInfo().name()).isEqualTo("Gemumasuta");
		assertThat(claude.getServerInstructions()).isEqualTo("These are the stories of a game master who plays in person. "
				+ "Call how_to_write before you write anything. "
				+ "The game master may have brought rulebooks: before you rely on a rule, a number or a price, look it up with search_books, and read on with read_book_page. "
				+ "You can only suggest: everything waits in Gemumasuta until the game master keeps it there. "
				+ "To correct or improve what a story already has, read it with read_story and read_session, then put your whole review into one call of suggest_changes. "
				+ "For a new story or a new session, suggest it first, then add its people and scenes one at a time with add_to_suggestion. "
				+ "Always give the game master the link you get back.");
	}

	@Test
	void one_tool_names_the_games_and_the_others_point_to_it() {
		assertThat(this.<List<String>>read(answer(claude, "list_stories", Map.of()), "$.games[*].key"))
				.contains("draw-steel").containsExactlyElementsOf(RealGames.listed());
		assertThat(claude.listTools().tools()).allSatisfy(tool ->
				assertThat(tool.description() + tool.inputSchema()).doesNotContain(RealGames.listed()));
		assertThat(claude.listTools().tools()).filteredOn(tool -> List.of("search_books", "read_book_page", "how_to_write", "suggest_story").contains(tool.name()))
				.hasSize(4).allSatisfy(tool -> assertThat(tool.inputSchema().toString()).contains("from list_stories"));
	}

	@Test
	void stories_are_listed_with_their_sessions() {
		var answer = answer(claude, "list_stories", Map.of());

		assertThat(this.<List<String>>read(answer, "$.stories[*].id")).containsExactly(id(story));
		assertThat(this.<String>read(answer, "$.stories[0].premise")).isEqualTo("A quiet job");
		assertThat(this.<String>read(answer, "$.stories[0].game")).isEqualTo("shadowrun-6e");
		assertThat(this.<List<String>>read(answer, "$.stories[0].sessions[*].id")).containsExactly(session.value().toString());
		assertThat(this.<List<Object>>read(answer(client(stranger, "Claude"), "list_stories", Map.of()), "$.stories")).isEmpty();
	}

	@Test
	void a_story_is_read_with_secrets_facts_and_what_players_know() {
		evenings.learn(gm, evenings.start(gm, session).id(), ship);

		var answer = answer(claude, "read_story", Map.of("storyId", id(story)));

		assertThat(this.<String>read(answer, "$.title")).isEqualTo("Wet Neon");
		assertThat(this.<List<String>>read(answer, "$.people[*].name")).containsExactly("Ann");
		assertThat(this.<List<String>>read(answer, "$.people[*].id")).containsExactly(ann.toString());
		assertThat(this.<List<String>>read(answer, "$.secrets[?(@.playersKnow == true)].id")).containsExactly(ship.toString());
		assertThat(this.<List<String>>read(answer, "$.secrets[?(@.playersKnow == false)].text")).containsExactly("Ann owes money.");
		assertThat(this.<List<String>>read(answer, "$.facts[*].text")).containsExactly("The bar burned down.");
		assertThat(this.<List<String>>read(answer, "$.sessions[*].title")).containsExactly("Friday");
	}

	@Test
	void a_session_is_read_with_what_happened_in_play() {
		assertThat(this.<Object>read(answer(claude, "read_session", Map.of("sessionId", session.value().toString())), "$.played")).isNull();
		var evening = evenings.start(gm, session).id();
		evenings.enter(gm, evening, pier);
		evenings.learn(gm, evening, ship);
		evenings.note(gm, evening, "Bo fell into the water.");
		evenings.keep(gm, evening, improvised(evening, "A gull", "A gull steals the map."));
		improvised(evening, "A dog", "A dog that never came.");

		var answer = answer(claude, "read_session", Map.of("sessionId", session.value().toString()));

		assertThat(this.<List<String>>read(answer, "$.session.scenes[*].name")).containsExactly("The pier");
		assertThat(this.<List<String>>read(answer, "$.session.scenes[0].readAloud")).containsExactly("Rain.");
		assertThat(this.<List<String>>read(answer, "$.played.scenesVisited")).containsExactly(pier.toString());
		assertThat(this.<List<String>>read(answer, "$.played.secretsPlayersKnow")).containsExactly(ship.toString());
		assertThat(this.<List<String>>read(answer, "$.played.log")).contains("Bo fell into the water.");
		assertThat(this.<List<String>>read(answer, "$.played.improvised[*].read")).containsExactly("A gull steals the map.");
	}

	@Test
	void how_to_write_says_what_fits_the_game() {
		var answer = answer(claude, "how_to_write", Map.of("game", "shadowrun-6e"));

		assertThat(this.<String>read(answer, "$.style")).contains("HOW IT SOUNDS", "WHAT NEVER HAPPENS", "THE GAME");
		assertThat(this.<List<String>>read(answer, "$.sheet[*].fields[*].key")).contains("body", "metatype");
		assertThat(this.<List<String>>read(answer, "$.map.things[?(@.kind == 'LIGHT')].looks[*]")).containsExactly("NEON", "FIRE");
		assertThat(refusal(claude, "how_to_write", Map.of("game", "Chess!"))).contains("Chess!", "shadowrun-6e", "paranoia-perfect");
	}

	@Test
	void books_of_the_game_master_are_searched_and_read_a_page_at_a_time() {
		var kettles = books.add(gm, GameKeys.SHADOWRUN, Language.ENGLISH, "Kettles", 3, List.of(OpenBooks.text("Whistling", "Roll 2d6.")),
				List.of(OpenBooks.text("Mending", "Mending. " + "word ".repeat(5_000)), OpenBooks.text("Tea", "Hot.")));
		books.add(stranger, GameKeys.SHADOWRUN, Language.ENGLISH, "Secret spoons", List.of(OpenBooks.text("Whistling spoons", "Whistling.")));

		var found = answer(librarian, "search_books", Map.of("game", "shadowrun-6e", "words", "whistling"));
		assertThat(this.<List<String>>read(found, "$.books[*].title")).containsExactly("Kettles");
		assertThat(this.<Boolean>read(found, "$.books[0].readToTheEnd")).isFalse();
		assertThat(this.<List<String>>read(found, "$.passages[*].text")).containsExactly("Roll 2d6.");
		assertThat(this.<Integer>read(found, "$.passages[0].page")).isEqualTo(1);
		var mending = answer(librarian, "search_books", Map.of("game", "shadowrun-6e", "words", "mending"));
		assertThat(this.<Boolean>read(mending, "$.passages[0].cut")).isTrue();
		assertThat(this.<String>read(mending, "$.passages[0].text")).hasSize(1_500);

		var page = answer(librarian, "read_book_page", Map.of("game", "shadowrun-6e", "bookId", kettles.toString(), "page", 2));
		assertThat(this.<String>read(page, "$.passages[0].text")).hasSize(12_000);
		assertThat(this.<List<Object>>read(page, "$.passages")).hasSize(1);
		assertThat(this.<List<String>>read(answer(librarian, "search_books", Map.of("game", "paranoia-perfect", "words", "whistling")), "$.books")).isEmpty();
	}

	@Test
	void whoever_may_not_read_books_learns_how_to_change_that_and_nothing_about_the_books() {
		var kettles = books.add(gm, GameKeys.SHADOWRUN, Language.ENGLISH, "Secret kettles", List.of(OpenBooks.text("Whistling", "Roll 2d6."))).toString();
		worlds.create(gm, new NewWorld(GameKeys.SHADOWRUN, null, "Steam", "", "", List.of(), List.of(), List.of()));
		var page = Map.<String, Object>of("game", "shadowrun-6e", "bookId", kettles, "page", 1);

		assertThat(refusal(claude, "search_books", Map.of("game", "shadowrun-6e", "words", "whistling"))).contains("\"AI\"").doesNotContain("kettles", "2d6");
		assertThat(refusal(claude, "read_book_page", page)).contains("\"AI\"").doesNotContain("kettles", "2d6");
		assertThat(refusal(claude, "read_book_page", with(page, "bookId", UUID.randomUUID().toString()))).isEqualTo(refusal(claude, "read_book_page", page));
	}

	@Test
	void where_somebody_or_something_is_from_is_told_only_to_whoever_may_read_books() {
		var kettles = books.add(gm, GameKeys.SHADOWRUN, Language.ENGLISH, "Secret kettles", List.of(OpenBooks.text("Whistling", "Roll 2d6.")));
		var place = new Place(kettles, 1);
		var before = worlds.view(gm, story).people().getFirst();
		people.revise(gm, story, ann, new Profile("Ann", "", false, "", "", "", "", "", List.of(), List.of(), "", Map.of(), List.of(), List.of(), ""), place, before.version());
		var evening = evenings.start(gm, session).id();
		var cue = evenings.improvise(gm, evening, pier, Improvisation.written("They search", "It opens.", List.of(), "", List.of(Find.written("Kettle", "1", "Hot.", place)))).cues().getLast();
		evenings.keep(gm, evening, cue.id());

		var asked = Map.<String, Object>of("sessionId", session.value().toString());
		assertThat(this.<String>read(answer(librarian, "read_story", Map.of("storyId", id(story))), "$.people[0].source.book")).isEqualTo("Secret kettles");
		assertThat(this.<Map<String, Object>>read(answer(librarian, "read_story", Map.of("storyId", id(story))), "$.people[0].source")).containsOnlyKeys("bookId", "book", "page", "printed");
		assertThat(this.<String>read(answer(librarian, "read_session", asked), "$.played.improvised[0].finds[0].page.book")).isEqualTo("Secret kettles");
		assertThat(answer(claude, "read_story", Map.of("storyId", id(story)))).contains("Ann").doesNotContain("Secret kettles", kettles.toString());
		assertThat(answer(claude, "read_session", asked)).contains("Kettle").doesNotContain("Secret kettles", kettles.toString());
	}

	@Test
	void a_book_of_somebody_else_or_a_page_that_is_not_there_is_not_found() {
		var kettles = books.add(gm, GameKeys.SHADOWRUN, Language.ENGLISH, "Kettles", List.of(OpenBooks.text("Whistling", "Roll 2d6."))).toString();
		var spy = client(stranger, "Claude", true);

		assertThat(this.<List<Object>>read(answer(spy, "search_books", Map.of("game", "shadowrun-6e", "words", "whistling")), "$.passages")).isEmpty();
		assertThat(refusal(spy, "read_book_page", Map.of("game", "shadowrun-6e", "bookId", kettles, "page", 1))).contains("not found");
		assertThat(refusal(librarian, "read_book_page", Map.of("game", "shadowrun-6e", "bookId", kettles, "page", 2))).contains("not found");
		assertThat(refusal(librarian, "read_book_page", Map.of("game", "shadowrun-6e", "bookId", "Kettles", "page", 1))).contains("search_books");
		assertThat(refusal(librarian, "search_books", Map.of("game", "shadowrun-6e", "words", " "))).contains("What to look for");
	}

	@Test
	void every_suggestion_is_answered_with_its_link() {
		var whole = answer(claude, "suggest_story", Map.of("game", "shadowrun-6e", "title", "Cold Harbour", "premise", "A ship", "tone", "Wet",
				"people", List.of(person("Mira")), "secrets", List.of(Map.of("name", "the ship", "text", "It is empty.")), "session", SESSION));
		var next = answer(claude, "suggest_session", with(SESSION, "storyId", id(story)));
		var scene = answer(claude, "suggest_scene", Map.of("sessionId", session.value().toString(), "scene", fight("The hold", ann.toString())));
		var person = answer(claude, "suggest_person", Map.of("storyId", id(story), "person", person("Jonas")));
		var added = answer(claude, "add_to_suggestion", Map.of("suggestionId", read(whole, "$.suggestionId"),
				"people", List.of(person("Olga")), "scenes", List.of(scene("The bridge", "Mira", "Olga"))));

		assertThat(List.of(whole, next, scene, person, added)).allSatisfy(answer ->
				assertThat(this.<String>read(answer, "$.link")).isEqualTo("http://localhost/suggestions/" + read(answer, "$.suggestionId")));
		assertThat(this.<String>read(added, "$.suggestionId")).isEqualTo(read(whole, "$.suggestionId"));
		assertThat(this.<List<String>>read(added, "$.names")).containsExactlyInAnyOrder("Mira", "the ship", "Olga");
		var waiting = Stream.of(whole, next, scene, person)
				.map(answer -> inbox.read(gm, new SuggestionId(UUID.fromString(read(answer, "$.suggestionId"))))).toList();
		assertThat(waiting).extracting(Suggestion::from).containsOnly("Claude");
		assertThat(waiting.getFirst().contents().scenes().getFirst().people()).hasSize(2);
		assertThat(worlds.stories(gm)).hasSize(1);

		waiting.forEach(one -> keeping.keep(gm, one.id(), one.contents(), one.version()));
		var hold = scripts.view(gm, session).scenes().getLast();
		assertThat(hold.fight().foes().getFirst().personId()).isEqualTo(ann);
		assertThat(hold.fight().map().rooms().getFirst().unexplored()).isTrue();
	}

	@Test
	void an_assistant_sees_which_language_to_write_in() {
		var french = worlds.create(gm, new NewWorld(GameKeys.SHADOWRUN, Language.FRENCH, "Pluie", "", "", List.of(), List.of(), List.of()));
		var answer = answer(client(gm, "Claude de"), "list_stories", Map.of());

		assertThat(this.<String>read(answer, "$.usualLanguage")).isEqualTo("de");
		assertThat(this.<List<String>>read(answer, "$.stories[*].language")).containsExactly("fr", null);
		assertThat(this.<String>read(answer(claude, "read_story", Map.of("storyId", id(french))), "$.language")).isEqualTo("fr");
		assertThat(this.<Object>read(answer(claude, "list_stories", Map.of()), "$.usualLanguage")).isNull();
		assertThat(this.<String>read(answer(claude, "how_to_write", Map.of("game", "shadowrun-6e")), "$.language")).contains("language of its story", "never translated");
	}

	@Test
	void every_language_is_offered_for_a_new_story() {
		assertThat(Suggested.LANGUAGES.split(", | or ")).containsExactly(Stream.of(Language.values()).map(Language::code).toArray(String[]::new));
	}

	@Test
	void a_new_story_has_the_language_the_assistant_names_or_else_the_usual_one() {
		var german = client(gm, "Claude de");
		var cold = Map.<String, Object>of("game", "shadowrun-6e", "title", "Cold Harbour", "premise", "A ship", "tone", "Wet", "session", SESSION);

		answer(german, "suggest_story", with(cold, "language", "fr"));
		answer(german, "suggest_story", cold);
		answer(claude, "suggest_story", with(cold, "title", "Warm Harbour"));

		assertThat(this.<List<String>>read(answer(claude, "list_waiting_suggestions", Map.of()), "$.suggestions[*].language")).containsExactly(null, "de", "fr");
		assertThat(refusal(claude, "suggest_story", with(cold, "language", "French"))).contains("\"French\"", "fr (Français)");
	}

	@Test
	void what_waits_is_listed_with_the_names_to_refer_to() {
		answer(claude, "suggest_session", with(with(SESSION, "storyId", id(story)), "people", List.of(person("Mira"))));

		var answer = answer(claude, "list_waiting_suggestions", Map.of());

		assertThat(this.<List<String>>read(answer, "$.suggestions[*].title")).containsExactly("The Long Night");
		assertThat(this.<List<String>>read(answer, "$.suggestions[0].names")).containsExactly("Mira");
		assertThat(this.<String>read(answer, "$.suggestions[0].storyId")).isEqualTo(id(story));
		assertThat(this.<String>read(answer, "$.suggestions[0].link")).startsWith("http://localhost/suggestions/");
		assertThat(this.<List<Object>>read(answer(client(stranger, "Claude"), "list_waiting_suggestions", Map.of()), "$.suggestions")).isEmpty();
	}

	@ParameterizedTest
	@ValueSource(strings = {"read_story", "read_session", "suggest_session", "suggest_scene", "suggest_person", "suggest_changes", "add_to_suggestion"})
	void somebody_elses_is_not_found(String tool) {
		var suggestion = read(answer(claude, "suggest_session", with(SESSION, "storyId", id(story))), "$.suggestionId");
		var input = switch (tool) {
			case "read_story" -> Map.<String, Object>of("storyId", id(story));
			case "read_session" -> Map.<String, Object>of("sessionId", session.value().toString());
			case "suggest_session" -> with(SESSION, "storyId", id(story));
			case "suggest_scene" -> Map.<String, Object>of("sessionId", session.value().toString(), "scene", scene("Mine"));
			case "suggest_person" -> Map.<String, Object>of("storyId", id(story), "person", person("Spy"));
			case "suggest_changes" -> Map.<String, Object>of("storyId", id(story), "secrets", List.of(Map.of("id", ship.toString(), "readAs", "abc", "text", "Mine")));
			case "add_to_suggestion" -> Map.<String, Object>of("suggestionId", suggestion, "people", List.of(person("Spy")));
			default -> throw new IllegalArgumentException(tool);
		};

		assertThat(refusal(client(stranger, "Claude"), tool, input)).contains("not found");

		assertThat(inbox.cards(stranger)).isEmpty();
		assertThat(inbox.cards(gm)).hasSize(1);
	}

	@Test
	void a_mistake_is_explained_and_can_be_corrected() {
		var wrong = Map.<String, Object>of("sessionId", session.value().toString(), "scene", scene("The bridge", "Mira"));

		assertThat(refusal(claude, "suggest_scene", wrong)).contains("\"Mira\"");
		assertThat(inbox.cards(gm)).isEmpty();

		answer(claude, "suggest_scene", with(wrong, "people", List.of(person("Mira"))));
		assertThat(inbox.cards(gm)).hasSize(1);
	}

	@Test
	void a_whole_review_is_one_suggestion_that_changes_only_what_it_names() {
		var review = Map.<String, Object>of("storyId", id(story),
				"people", List.of(Map.of("id", ann.toString(), "readAs", annAsRead(), "wants", "A way out", "sheet", Map.of("body", "5"), "reason", "She had no aim.")),
				"scenes", List.of(Map.of("id", pier.toString(), "readAs", pierAsRead(), "place", "Docks", "moments", List.of("A gull."))),
				"rewordings", List.of(Map.of("id", ship.toString(), "now", "empty", "instead", "full of rats"),
						Map.of("id", session.value().toString(), "now", "It rains.", "instead", "It pours.")));

		var answer = answer(claude, "suggest_changes", review);

		assertThat(this.<String>read(answer, "$.title")).isEqualTo("6 changes");
		assertThat(this.<String>read(answer(claude, "suggest_changes", review), "$.suggestionId")).isEqualTo(read(answer, "$.suggestionId"));
		var waiting = answer(claude, "list_waiting_suggestions", Map.of());
		assertThat(this.<List<Integer>>read(waiting, "$.suggestions[*].changes")).containsExactly(6);
		assertThat(this.<List<String>>read(waiting, "$.suggestions[0].about")).containsExactly("Ann", "a secret", "Friday", "The pier");
		assertThat(worlds.view(gm, story).people().getFirst().wants()).isEmpty();

		var opened = inbox.open(gm, new SuggestionId(UUID.fromString(read(answer, "$.suggestionId")))).comparison();
		keeping.keepChanges(gm, new SuggestionId(UUID.fromString(read(answer, "$.suggestionId"))),
				opened.standings().stream().map(standing -> standing.change().id()).toList(), opened.seen());
		assertThat(worlds.view(gm, story).people().getFirst()).satisfies(person -> {
			assertThat(person.wants()).isEqualTo("A way out");
			assertThat(person.name()).isEqualTo("Ann");
			assertThat(person.sheet()).isEqualTo(Map.of("body", "5"));
		});
		assertThat(worlds.view(gm, story).secrets().getFirst().text()).isEqualTo("The ship is full of rats.");
		assertThat(scripts.view(gm, session).opening()).isEqualTo("It pours.");
		assertThat(scripts.view(gm, session).scenes().getFirst()).satisfies(scene -> {
			assertThat(scene.place()).isEqualTo("Docks");
			assertThat(scene.moments()).containsExactly("A gull.");
			assertThat(scene.readAloud()).containsExactly("Rain.");
		});
	}

	@Test
	void the_atmosphere_of_a_scene_is_suggested_kept_read_and_changed() {
		var sessionId = session.value().toString();
		var yard = answer(claude, "suggest_scene", Map.of("sessionId", sessionId, "scene",
				with(scene("The yard"), "atmosphere", Map.of("time", "NIGHT", "season", "WINTER", "weather", "SNOW"))));
		var suggested = inbox.read(gm, new SuggestionId(UUID.fromString(read(yard, "$.suggestionId"))));
		keeping.keep(gm, suggested.id(), suggested.contents(), suggested.version());

		var asRead = answer(claude, "read_session", Map.of("sessionId", sessionId));
		assertThat(this.<Object>read(asRead, "$.session.scenes[0].atmosphere")).isNull();
		assertThat(this.<Map<String, Object>>read(asRead, "$.session.scenes[1].atmosphere"))
				.isEqualTo(Map.of("time", "NIGHT", "season", "WINTER", "weather", "SNOW"));

		var review = answer(claude, "suggest_changes", Map.of("storyId", id(story), "scenes", List.of(Map.of("id", this.<String>read(asRead, "$.session.scenes[1].id"),
				"readAs", this.<String>read(asRead, "$.session.scenes[1].readAs"), "atmosphere", Map.of("time", "MORNING", "season", "WINTER", "weather", "FOG")))));
		var changes = new SuggestionId(UUID.fromString(read(review, "$.suggestionId")));
		var opened = inbox.open(gm, changes).comparison();
		keeping.keepChanges(gm, changes, opened.standings().stream().map(standing -> standing.change().id()).toList(), opened.seen());
		assertThat(scripts.view(gm, session).scenes().getLast().atmosphere()).isEqualTo(new Atmosphere(DayTime.MORNING, Season.WINTER, Weather.FOG));
	}

	@Test
	void an_atmosphere_needs_only_its_time_of_day() {
		var timeless = Map.of("season", "WINTER", "weather", "SNOW");
		var sessionId = session.value().toString();

		assertThat(refusal(claude, "suggest_scene", Map.of("sessionId", sessionId, "scene", with(scene("The yard"), "atmosphere", timeless)))).contains("time");
		assertThat(refusal(claude, "suggest_changes", Map.of("storyId", id(story), "scenes",
				List.of(Map.of("id", pier.toString(), "readAs", pierAsRead(), "atmosphere", timeless))))).contains("time");
		assertThat(inbox.cards(gm)).isEmpty();

		var added = answer(claude, "suggest_scene", Map.of("sessionId", sessionId, "scene", with(scene("The bar"), "atmosphere", Map.of("time", "DAY"))));
		assertThat(inbox.read(gm, new SuggestionId(UUID.fromString(read(added, "$.suggestionId")))).contents().scenes().getFirst().atmosphere())
				.isEqualTo(new Atmosphere(DayTime.DAY, null, null));
		var changed = answer(claude, "suggest_changes", Map.of("storyId", id(story), "scenes",
				List.of(Map.of("id", pier.toString(), "readAs", pierAsRead(), "atmosphere", Map.of("time", "DAY")))));
		assertThat(inbox.open(gm, new SuggestionId(UUID.fromString(read(changed, "$.suggestionId")))).comparison().standings())
				.extracting(standing -> standing.change().after().all()).containsExactly(List.of(List.of("DAY", "", "")));
	}

	@Test
	void what_was_read_is_handed_back_so_that_an_edit_in_between_is_noticed() {
		var read = pierAsRead();
		var pierNow = scripts.view(gm, session).scenes().getFirst();
		scripts.rewriteScene(gm, session, pier, new NewScene(pierNow.name(), "Quay 9", pierNow.mood(), pierNow.atmosphere(), pierNow.readAloud(), pierNow.lookCloser(), pierNow.notes(),
				pierNow.people(), pierNow.secrets(), pierNow.moments(), pierNow.fight()), pierNow.version());

		var answer = answer(claude, "suggest_changes", Map.of("storyId", id(story),
				"story", Map.of("readAs", read(answer(claude, "read_story", Map.of("storyId", id(story))), "$.readAs"), "tone", "Loud"),
				"secrets", List.of(Map.of("id", ship.toString(), "readAs", read(answer(claude, "read_story", Map.of("storyId", id(story))),
						"$.secrets[0].readAs"), "text", "The ship is full.")),
				"sessions", List.of(Map.of("id", session.value().toString(), "readAs", read(answer(claude, "read_session",
						Map.of("sessionId", session.value().toString())), "$.session.readAs"), "opening", "It pours.")),
				"scenes", List.of(Map.of("id", pier.toString(), "readAs", read, "place", "Docks", "moments", List.of("A gull.")))));

		assertThat(inbox.open(gm, new SuggestionId(UUID.fromString(read(answer, "$.suggestionId")))).comparison().standings())
				.extracting(standing -> standing.change().field(), Standing::state)
				.containsExactly(tuple(Field.TONE, State.FITS), tuple(Field.SECRET, State.FITS), tuple(Field.OPENING, State.FITS),
						tuple(Field.PLACE, State.CHANGED_SINCE), tuple(Field.MOMENTS, State.FITS));
	}

	@Test
	void an_assistant_that_does_not_say_what_it_read_is_told_to() {
		var wanting = Map.<String, Object>of("id", ann.toString(), "wants", "Out");

		assertThat(refusal(claude, "suggest_changes", Map.of("storyId", id(story), "people", List.of(wanting)))).contains("readAs");
		assertThat(refusal(claude, "suggest_changes", Map.of("storyId", id(story), "people", List.of(with(wanting, "readAs", "")))))
				.contains("\"readAs\"", "the person \"Ann\"", "read_story");
		assertThat(inbox.cards(gm)).isEmpty();
	}

	@Test
	void a_change_that_does_not_fit_is_explained() {
		var missing = Map.<String, Object>of("storyId", id(story), "rewordings", List.of(Map.of("id", ship.toString(), "now", "The boat", "instead", "The ship")));
		assertThat(refusal(claude, "suggest_changes", missing)).contains("\"The boat\"", "exactly");
		assertThat(refusal(claude, "suggest_changes", Map.of("storyId", id(story)))).contains("nothing to change");
		assertThat(refusal(claude, "suggest_changes", Map.of("storyId", id(story), "people", List.of(Map.of("id", pier.toString(), "readAs", pierAsRead(), "wants", "Out")))))
				.contains("the scene \"The pier\"");
		assertThat(refusal(claude, "suggest_changes", Map.of("storyId", id(story), "scenes", List.of(Map.of("id", pier.toString(), "readAs", pierAsRead(), "fight", Map.of("map", Map.of()))))))
				.contains("map");
		assertThat(inbox.cards(gm)).isEmpty();
	}

	@Test
	void nothing_in_a_change_counts_as_left_out() throws Exception {
		var scene = with(with(with(Map.of("id", pier.toString(), "readAs", pierAsRead(), "place", "Docks"), "mood", null), "readAloud", null), "fight", null);

		assertThat(sent("suggest_changes", with(with(with(Map.of("storyId", id(story)), "story", null), "people", null), "scenes", List.of(scene))))
				.contains("\"isError\":false", "1 change");
	}

	@Test
	void malformed_input_is_answered_with_what_is_allowed() {
		var moody = with(scene("The bridge"), "mood", "GLOOMY");
		var identified = with(person("Mira"), "id", ann.toString());

		assertThat(refusal(claude, "suggest_scene", Map.of("sessionId", session.value().toString(), "scene", moody)))
				.contains("mood", "STREET", "SKYLINE");
		assertThat(refusal(claude, "suggest_person", Map.of("storyId", id(story)))).contains("person", "required");
		assertThat(refusal(claude, "suggest_person", Map.of("storyId", id(story), "person", identified))).contains("id");
		assertThat(refusal(claude, "read_story", Map.of("storyId", "Wet Neon"))).contains("Wet Neon", "list_stories");
		assertThat(inbox.cards(gm)).isEmpty();
	}

	@Test
	void what_an_assistant_sends_is_not_logged(CapturedOutput log) {
		refusal(claude, "suggest_scene", Map.of("sessionId", session.value().toString(), "scene", with(scene("The bridge"), "The butler did it", 1)));

		assertThat(log).doesNotContain("butler");
	}

	@Test
	void only_our_own_pages_and_claude_may_call_from_a_browser() throws Exception {
		assertThat(send(PING).statusCode()).isEqualTo(200);
		assertThat(send(PING, "Origin", "http://localhost").statusCode()).isEqualTo(200);
		assertThat(send(PING, "Origin", "https://claude.ai").statusCode()).isEqualTo(200);
		for (var other : List.of("https://evil.example", "http://claude.ai", "https://claude.ai.evil.example", "https://evil.claude.ai", "null")) {
			assertThat(send(PING, "Origin", other).statusCode()).as(other).isEqualTo(403);
		}
	}

	@ParameterizedTest
	@CsvSource({"tools/call, MismatchedInputException", "initialize, code -32603"})
	void a_call_that_cannot_be_read_tells_nothing_about_the_inside(String method, String trace, CapturedOutput log) throws Exception {
		var answer = send("""
				{"jsonrpc": "2.0", "id": 7, "method": "%s", "params": "The butler did it"}""".formatted(method));

		assertThat(answer.statusCode()).isEqualTo(200);
		assertThat(this.<Object>read(answer.body(), "$")).hasToString(
				"{jsonrpc=2.0, id=7, error={code=-32603, message=Something went wrong in Gemumasuta. Try again later.}}");
		assertThat(log).containsPattern("An assistant's request failed: .*" + trace).doesNotContain("butler");
	}

	@ParameterizedTest
	@ValueSource(strings = {"The butler did it", "[]", "", "{\"jsonrpc\": \"2.0\", \"id\": 1, \"result\": {\"text\": \"The butler did it\"}}"})
	void what_is_not_a_call_is_refused_without_a_stack_trace(String body, CapturedOutput log) throws Exception {
		var answer = send(body);

		assertThat(answer.statusCode()).isEqualTo(400);
		assertThat(this.<Map<String, Object>>read(answer.body(), "$")).containsOnlyKeys("jsonrpc", "id", "error");
		assertThat(this.<Map<String, Object>>read(answer.body(), "$.error")).containsOnlyKeys("code", "message").containsEntry("code", -32600);
		assertThat(log).contains("400, code -32600").doesNotContain("butler");
	}

	@Test
	void an_unknown_method_leaves_a_trace_without_its_name(CapturedOutput log) throws Exception {
		assertThat(send("""
				{"jsonrpc": "2.0", "id": 1, "method": "butler"}""").body()).contains("-32601");

		assertThat(log).contains("code -32601").doesNotContain("butler");
	}

	@ParameterizedTest
	@CsvSource({"2025-06-18, The butler", "The butler, Claude"})
	void what_an_assistant_says_about_itself_is_not_logged(String protocol, String name, CapturedOutput log) throws Exception {
		send("""
				{"jsonrpc": "2.0", "id": 1, "method": "initialize", "params": {"protocolVersion": "%s", "capabilities": {},
				 "clientInfo": {"name": "%s", "version": "1"}}}""".formatted(protocol, name));

		assertThat(log).doesNotContain("butler");
	}

	@Test
	void nothing_in_an_optional_part_counts_as_left_out() throws Exception {
		var map = Map.of("width", 10, "height", 8, "ground", "METAL",
				"things", List.of(with(with(Map.of("kind", "COVER", "x", 2, "y", 2, "w", 1, "h", 1), "look", null), "state", null)));
		var fight = with(with(fight("The hold", ann.toString()), "notes", null), "secrets", null);
		var mapped = with(fight, "fight", with(asMap(fight.get("fight")), "map", with(map, "rooms", null)));
		var somebody = with(with(person("Mira"), "skills", null), "sheet", with(Map.of("body", "4"), "metatype", null));

		assertThat(sent("suggest_session", with(with(with(SESSION, "storyId", id(story)), "people", null), "secrets", null))).contains("\"isError\":false");
		assertThat(sent("suggest_scene", with(Map.of("sessionId", session.value().toString(), "scene", with(scene("The pier"), "fight", null)), "people", null))).contains("\"isError\":false");
		assertThat(sent("suggest_scene", Map.of("sessionId", session.value().toString(), "scene", mapped))).contains("\"isError\":false");
		assertThat(sent("suggest_person", with(Map.of("storyId", id(story), "person", somebody), "secrets", null))).contains("\"isError\":false");

		assertThat(inbox.cards(gm)).hasSize(4);
	}

	@Test
	void nothing_in_a_required_part_is_still_refused() throws Exception {
		assertThat(sent("read_story", with(Map.of(), "storyId", null))).contains("\"isError\":true", "storyId");
		assertThat(sent("suggest_scene", Map.of("sessionId", session.value().toString(), "scene", with(scene("The pier"), "mood", null))))
				.contains("\"isError\":true", "mood");
		assertThat(sent("suggest_scene", Map.of("sessionId", session.value().toString(), "scene",
				with(scene("The pier"), "readAloud", Collections.singletonList(null))))).contains("\"isError\":true", "readAloud");
		assertThat(inbox.cards(gm)).isEmpty();
	}

	@Test
	void two_callers_at_the_same_time_are_never_mistaken_for_each_other() throws Exception {
		var otherStory = worlds.create(stranger, new NewWorld(GameKeys.PARANOIA, null, "Soap", "", "", List.of(), List.of(), List.of()));
		var openCode = client(stranger, "OpenCode");
		try (var threads = Executors.newVirtualThreadPerTaskExecutor()) {
			var waiting = transaction.execute(_ -> {
				suggestions.reserve(gm);
				var held = threads.submit(() -> answer(claude, "suggest_person", Map.of("storyId", id(story), "person", person("Mira"))));
				await().until(() -> jdbc.sql("SELECT count(*) FROM pg_locks WHERE NOT granted").query(Integer.class).single() > 0);
				answer(openCode, "suggest_person", Map.of("storyId", id(otherStory), "person", with(person("Bob"), "sheet", Map.of())));
				assertThat(held.isDone()).isFalse();
				return held;
			});
			waiting.get();
		}

		assertThat(this.<Object>read(answer(claude, "list_waiting_suggestions", Map.of()), "$.suggestions[*]['title', 'from']"))
				.hasToString("[{\"title\":\"Mira\",\"from\":\"Claude\"}]");
		assertThat(this.<Object>read(answer(openCode, "list_waiting_suggestions", Map.of()), "$.suggestions[*]['title', 'from']"))
				.hasToString("[{\"title\":\"Bob\",\"from\":\"OpenCode\"}]");
	}

	/** Without the client, which leaves out every null by itself. */
	private String annAsRead() {
		return read(answer(claude, "read_story", Map.of("storyId", id(story))), "$.people[0].readAs");
	}

	private String pierAsRead() {
		return read(answer(claude, "read_session", Map.of("sessionId", session.value().toString())), "$.session.scenes[0].readAs");
	}

	private String sent(String tool, Map<String, Object> input) throws Exception {
		return send(new JsonMapper().writeValueAsString(Map.of("jsonrpc", "2.0", "id", 1, "method", "tools/call",
				"params", Map.of("name", tool, "arguments", input)))).body();
	}

	private HttpResponse<String> send(String body, String... headers) throws Exception {
		var request = HttpRequest.newBuilder(URI.create("http://localhost:" + port + "/mcp")).header("X-Caller", gm.value() + " Claude")
				.header("Content-Type", "application/json").header("Accept", "application/json, text/event-stream")
				.POST(BodyPublishers.ofString(body));
		if (headers.length > 0) {
			request.headers(headers);
		}
		try (var http = HttpClient.newHttpClient()) {
			return http.send(request.build(), BodyHandlers.ofString());
		}
	}

	@SuppressWarnings("unchecked")
	private static Map<String, Object> asMap(Object value) {
		return (Map<String, Object>) value;
	}

	private UUID improvised(UUID evening, String prompt, String read) {
		return evenings.improvise(gm, evening, pier, new Improvisation(prompt, read, List.of(), "", List.of())).cues().stream()
				.filter(cue -> cue.read().equals(read)).map(EveningView.Cue::id).findFirst().orElseThrow();
	}

	private McpSyncClient client(GmId who, String assistant) {
		return client(who, assistant, false);
	}

	private McpSyncClient client(GmId who, String assistant, boolean books) {
		var transport = HttpClientStreamableHttpTransport.builder("http://localhost:" + port).endpoint("/mcp")
				.httpRequestCustomizer((request, _, _, _, _) -> request.header("X-Caller", who.value() + " " + assistant).header("X-Books", String.valueOf(books))).build();
		var client = McpClient.sync(transport).build();
		client.initialize();
		clients.add(client);
		return client;
	}

	private static String answer(McpSyncClient client, String tool, Map<String, Object> input) {
		var result = client.callTool(CallToolRequest.builder(tool).arguments(input).build());
		assertThat(result.isError()).as(text(result)).isNotEqualTo(true);
		return text(result);
	}

	private static String refusal(McpSyncClient client, String tool, Map<String, Object> input) {
		var result = client.callTool(CallToolRequest.builder(tool).arguments(input).build());
		assertThat(result.isError()).as(text(result)).isTrue();
		return text(result);
	}

	private static String text(CallToolResult result) {
		return ((TextContent) result.content().getFirst()).text();
	}

	private <T> T read(String json, String path) {
		return JsonPath.read(json, path);
	}

	private static String id(CampaignId campaign) {
		return campaign.value().toString();
	}

	private static Map<String, Object> with(Map<String, Object> input, String key, Object value) {
		var more = new HashMap<>(input);
		more.put(key, value);
		return more;
	}

	private static Map<String, Object> person(String name) {
		return with(Map.of("name", name, "role", "Smuggler", "wants", "A way out", "fears", "Water", "look", "Tall", "voice", "Low",
				"hello", "You again.", "ask", List.of(Map.of("topic", "The ship", "say", "What ship?", "how", "Too fast")), "push", List.of(),
				"never", "That she was there"), "sheet", Map.of("body", "4"));
	}

	private static Map<String, Object> scene(String name, String... people) {
		return Map.of("name", name, "place", "Docks", "mood", "INDUSTRIAL", "readAloud", List.of("Rain."),
				"lookCloser", List.of(Map.of("what", "Rope", "text", "Freshly cut")), "moments", List.of(), "people", List.of(people));
	}

	private static Map<String, Object> fight(String name, String opponent) {
		return with(scene(name, opponent), "fight", Map.of("name", "Ambush", "begin", "Now!", "plan", "They flank.", "twist", "Lights out.",
				"endings", List.of(Map.of("when", "They win", "text", "Silence.")),
				"map", Map.of("width", 10, "height", 8, "ground", "METAL",
						"things", List.of(Map.of("kind", "COVER", "look", "CRATE", "x", 2, "y", 2, "w", 1, "h", 1)),
						"rooms", List.of(Map.of("name", "Hold", "x", 0, "y", 0, "w", 4, "h", 4, "ground", "WOOD", "unexplored", true))),
				"opponents", List.of(Map.of("who", opponent, "name", "Guard", "x", 1, "y", 1)),
				"playerSpots", List.of(Map.of("x", 8, "y", 7))));
	}

	private static NewScene written(String name) {
		return new NewScene(name, "", Mood.STREET, null, List.of("Rain."), List.of(), List.of(), List.of(), List.of(), List.of(), null);
	}

	private static NewPerson person(UUID id, String name) {
		return new NewPerson(id, name, "", false, "", "", "", "", "", List.of(), List.of(), "", Map.of(), List.of(), List.of(), "");
	}

	/** Stands in for the real door, which identity owns: names the account and has the assistant as an attribute. */
	@TestConfiguration(proxyBeanMethods = false)
	static class Door {

		@Bean
		@Order(Ordered.HIGHEST_PRECEDENCE)
		SecurityFilterChain openForWhoeverSaysSo(HttpSecurity http) {
			return http.securityMatcher("/mcp").csrf(csrf -> csrf.disable())
					.authorizeHttpRequests(requests -> requests.anyRequest().authenticated())
					.addFilterBefore(new Announced(), AuthorizationFilter.class)
					.build();
		}
	}

	private static class Announced extends OncePerRequestFilter {

		@Override
		protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response, FilterChain chain) throws ServletException, IOException {
			var caller = request.getHeader("X-Caller").split(" ");
			var principal = new DefaultOAuth2AuthenticatedPrincipal(caller[0], about(caller, Boolean.parseBoolean(request.getHeader("X-Books"))), AuthorityUtils.NO_AUTHORITIES);
			SecurityContextHolder.setContext(new SecurityContextImpl(new TestingAuthenticationToken(principal, "", AuthorityUtils.NO_AUTHORITIES)));
			chain.doFilter(request, response);
		}

		private static Map<String, Object> about(String[] caller, boolean books) {
			return caller.length == 2 ? Map.of("assistant", caller[1], "books", books)
					: Map.of("assistant", caller[1], "books", books, "language", Language.of(caller[2]));
		}
	}
}
