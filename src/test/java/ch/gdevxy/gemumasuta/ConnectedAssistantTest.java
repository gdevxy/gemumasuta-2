package ch.gdevxy.gemumasuta;

import static java.util.Map.entry;
import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import ch.gdevxy.gemumasuta.bookshelf.OpenBooks;
import ch.gdevxy.gemumasuta.identity.PublishedDocuments;
import ch.gdevxy.gemumasuta.identity.adapter.in.web.AssistantFlow;
import ch.gdevxy.gemumasuta.identity.adapter.in.web.AssistantFlow.Tokens;
import ch.gdevxy.gemumasuta.ruleset.GameKeys;
import ch.gdevxy.gemumasuta.ruleset.GameSystem;
import ch.gdevxy.gemumasuta.ruleset.domain.Game;
import ch.gdevxy.gemumasuta.ruleset.domain.Game.Availability;
import ch.gdevxy.gemumasuta.ruleset.domain.Games;
import ch.gdevxy.gemumasuta.shared.GmId;
import ch.gdevxy.gemumasuta.shared.Language;
import com.jayway.jsonpath.JsonPath;
import io.modelcontextprotocol.client.McpClient;
import io.modelcontextprotocol.client.McpSyncClient;
import io.modelcontextprotocol.client.transport.HttpClientStreamableHttpTransport;
import io.modelcontextprotocol.client.transport.McpHttpClientTransportAuthorizationException;
import io.modelcontextprotocol.spec.McpSchema.CallToolRequest;
import io.modelcontextprotocol.spec.McpSchema.TextContent;
import java.net.CookieManager;
import java.net.HttpCookie;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpRequest.BodyPublishers;
import java.net.http.HttpResponse;
import java.net.http.HttpResponse.BodyHandlers;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.stream.Stream;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.context.SpringBootTest.WebEnvironment;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.context.annotation.Import;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

/** An assistant with access that was really issued, through the real door of a running server. */
@SpringBootTest(webEnvironment = WebEnvironment.RANDOM_PORT)
@AutoConfigureMockMvc
@Import({TestDatabase.class, PublishedDocuments.class, OpenBooks.class, OtherTimes.class})
@ActiveProfiles("test")
class ConnectedAssistantTest {

	private static final String LIST_STORIES = """
			{"jsonrpc": "2.0", "id": 7, "method": "tools/call", "params": {"name": "list_stories", "arguments": {}}}""";
	private static final Map<String, Object> EVENING = Map.of("title", "The Long Night", "recap", "", "opening", "It rains.",
			"timeline", List.of(Map.of("at", "22:00", "what", "The ship leaves")));

	private final CookieManager cookies = new CookieManager();
	private final HttpClient browser = HttpClient.newBuilder().cookieHandler(cookies).build();
	private final HttpClient stranger = HttpClient.newHttpClient();

	@LocalServerPort
	private int port;
	@Autowired
	private MockMvc http;
	@Autowired
	private JsonMapper json;
	@Autowired
	private JdbcClient database;
	@Autowired
	private OpenBooks books;
	@Autowired
	private Games games;

	private AssistantFlow flow;
	private GmId gm;
	private String clientId;
	private Tokens tokens;
	private String story;
	private String session;

	@BeforeEach
	void a_game_master_with_a_story_allows_claude() throws Exception {
		api("GET", "/sign-in-options", null);
		api("POST", "/sign-in/local", null);
		gm = new GmId(database.sql("SELECT id FROM identity.account").query(UUID.class).single());
		var sample = api("POST", "/samples/berth-nine", Map.of());
		story = sample.get("campaignId").asString();
		session = sample.get("sessionId").asString();
		flow = new AssistantFlow(http);
		clientId = AssistantFlow.clientOf(AssistantFlow.CLAUDE);
		tokens = flow.allow(clientId, flow.askFor(clientId, AssistantFlow.CLAUDE, gm), gm);
	}

	@AfterEach
	void leave_nothing_behind() throws Exception {
		for (var connection : api("GET", "/connections", null)) {
			api("DELETE", "/connections/" + connection.get("id").asString(), null);
		}
		for (var suggestion : api("GET", "/suggestions", null)) {
			api("DELETE", "/suggestions/" + suggestion.get("id").asString(), null);
		}
		for (var campaign : api("GET", "/campaigns", null)) {
			api("DELETE", "/campaigns/" + campaign.get("id").asString(), null);
		}
		browser.close();
		stranger.close();
	}

	@Test
	void an_assistant_connects_reads_suggests_and_is_disconnected() throws Exception {
		try (var claude = client(tokens)) {
			assertThat(JsonPath.<List<String>>read(call(claude, "list_stories", Map.of()), "$.stories[*].id")).containsExactly(story);
			assertThat(JsonPath.<List<Object>>read(call(claude, "read_story", Map.of("storyId", story)), "$.people")).isNotEmpty();
			assertThat(JsonPath.<String>read(call(claude, "read_story", Map.of("storyId", story)), "$.language")).isEqualTo("en");
			assertThat(JsonPath.<List<Object>>read(call(claude, "read_session", Map.of("sessionId", session)), "$.session.scenes")).isNotEmpty();
			assertThat(JsonPath.<String>read(call(claude, "how_to_write", Map.of("game", "shadowrun-6e")), "$.style")).isNotBlank();

			var whole = suggest(claude, "suggest_story", Map.of("game", "shadowrun-6e", "title", "Cold Harbour", "premise", "A ship", "tone", "Wet", "language", "fr",
					"people", List.of(person("Mira")), "session", EVENING));
			var next = suggest(claude, "suggest_session", Map.of("storyId", story, "title", "Saturday", "recap", "", "opening", "", "timeline", List.of()));
			var scene = suggest(claude, "suggest_scene", Map.of("sessionId", session, "scene", scene("The hold")));
			var person = suggest(claude, "suggest_person", Map.of("storyId", story, "person", person("Jonas")));
			assertThat(suggest(claude, "add_to_suggestion", Map.of("suggestionId", whole, "scenes", List.of(scene("The bridge", "Mira"))))).isEqualTo(whole);
			assertThat(JsonPath.<List<Object>>read(call(claude, "list_waiting_suggestions", Map.of()), "$.suggestions")).hasSize(4);
			assertThat(api("GET", "/campaigns", null)).hasSize(1);

			assertThat(api("GET", "/suggestions/" + whole, null).get("from").asString()).isEqualTo("Claude");
			var kept = keep(whole);
			assertThat(api("GET", "/campaigns/" + kept.get("campaignId").asString(), null).get("campaign").get("language").asString()).isEqualTo("fr");
			assertThat(names(api("GET", "/sessions/" + kept.get("sessionId").asString(), null).get("scenes"))).containsExactly("The bridge");
			assertThat(api("GET", "/sessions/" + keep(next).get("sessionId").asString(), null).get("title").asString()).isEqualTo("Saturday");
			assertThat(keep(scene).get("sessionId").asString()).isEqualTo(session);
			assertThat(names(api("GET", "/sessions/" + session, null).get("scenes"))).endsWith("The hold");
			assertThat(keep(person).get("campaignId").asString()).isEqualTo(story);
			assertThat(names(api("GET", "/campaigns/" + story, null).get("people"))).contains("Jonas");
			assertThat(api("GET", "/suggestions", null)).isEmpty();
		}

		var renewed = renew();
		assertThat(knock(tokens.access(), LIST_STORIES).statusCode()).isEqualTo(401);
		try (var claude = client(renewed)) {
			assertThat(JsonPath.<List<Object>>read(call(claude, "list_stories", Map.of()), "$.stories")).hasSize(2);

			api("DELETE", "/connections/" + api("GET", "/connections", null).get(0).get("id").asString(), null);

			assertThatThrownBy(() -> call(claude, "list_stories", Map.of())).isInstanceOf(McpHttpClientTransportAuthorizationException.class);
		}
		var refused = knock(renewed.access(), LIST_STORIES);
		assertThat(refused.statusCode()).isEqualTo(401);
		assertThat(refused.headers().firstValue("WWW-Authenticate")).get().asString()
				.contains("resource_metadata=\"http://localhost/.well-known/oauth-protected-resource/mcp\"");
		assertThat(flow.renew(clientId, renewed.refresh()).getStatus()).isEqualTo(400);
	}

	@Test
	void an_assistant_reads_books_only_while_its_game_master_allows_it() throws Exception {
		var kettles = books.add(gm, GameKeys.SHADOWRUN, Language.ENGLISH, "Kettles", List.of(OpenBooks.text("Whistling", "Roll 2d6.")));
		var connection = "/connections/" + api("GET", "/connections", null).get(0).get("id").asString();
		var question = Map.<String, Object>of("game", "shadowrun-6e", "words", "whistling");
		try (var claude = client(tokens)) {
			assertThatThrownBy(() -> call(claude, "search_books", question)).hasMessageContaining("\"AI\"");

			api("PUT", connection, Map.of("books", true));
			assertThat(JsonPath.<List<String>>read(call(claude, "search_books", question), "$.passages[*].text")).containsExactly("Roll 2d6.");
			assertThat(call(claude, "read_book_page", Map.of("game", "shadowrun-6e", "bookId", kettles.toString(), "page", 1))).contains("Roll 2d6.");

			api("PUT", connection, Map.of("books", false));
			assertThatThrownBy(() -> call(claude, "search_books", question)).hasMessageContaining("\"AI\"");
		} finally {
			books.remove(kettles);
		}
	}

	@Test
	void nobody_hears_of_a_hidden_game() throws Exception {
		var hidden = games.all().stream().filter(game -> game.availability() == Availability.HIDDEN).map(Game::system).toList();
		assertThat(hidden).extracting(GameSystem::key).contains(OtherTimes.HIDDEN);

		try (var claude = client(tokens)) {
			var heard = List.of(api("GET", "/games", null).toString(), api("GET", "/samples", null).toString(), claude.listTools().tools().toString(),
					claude.getServerInstructions(), call(claude, "list_stories", Map.of()));

			assertThat(heard).allSatisfy(answer -> assertThat(answer).doesNotContain(OtherTimes.HIDDEN_STORY));
			assertThat(moodsOnlyOf(hidden)).allSatisfy(mood -> assertThat(heard).noneMatch(answer -> answer.contains(mood)));
			assertThat(hidden).allSatisfy(game -> {
				assertThat(heard).allSatisfy(answer -> assertThat(answer).doesNotContain(game.key().value(), game.name()));
				assertThatThrownBy(() -> call(claude, "how_to_write", Map.of("game", game.key().value()))).message().contains("shadowrun-6e").doesNotContain(game.name());
			});
		}
		assertThat(send("POST", "/samples/" + OtherTimes.HIDDEN_STORY, Map.of()).statusCode()).isEqualTo(404);
	}

	private List<String> moodsOnlyOf(List<GameSystem> hidden) {
		var known = games.all().stream().map(Game::system).filter(game -> !hidden.contains(game)).flatMap(game -> game.battlefield().scenery().moods().stream()).toList();
		return hidden.stream().flatMap(game -> game.battlefield().scenery().moods().stream()).filter(mood -> !known.contains(mood)).toList();
	}

	/** Assistants offer to read a stream. They get one whole answer, and no for a stream that stays open. */
	@Test
	void whoever_asks_for_a_stream_gets_a_whole_answer() throws Exception {
		var answer = knock(tokens.access(), LIST_STORIES);

		assertThat(answer.statusCode()).isEqualTo(200);
		assertThat(answer.headers().firstValue("Content-Type")).get().asString().startsWith("application/json");
		assertThat(JsonPath.<String>read(answer.body(), "$.result.content[0].text")).contains(story);

		var open = HttpRequest.newBuilder(address("/mcp")).header("Authorization", "Bearer " + tokens.access()).header("Accept", "text/event-stream").build();
		assertThat(stranger.send(open, BodyHandlers.ofString()).statusCode()).isEqualTo(405);
	}

	@Test
	void a_session_cookie_does_not_open_the_door_and_access_opens_nothing_else() throws Exception {
		assertThat(api("GET", "/campaigns", null)).hasSize(1);

		assertThat(browser.send(knocking(null, LIST_STORIES), BodyHandlers.ofString()).statusCode()).isEqualTo(401);
		var elsewhere = HttpRequest.newBuilder(address("/api/campaigns")).header("Authorization", "Bearer " + tokens.access()).build();
		assertThat(stranger.send(elsewhere, BodyHandlers.ofString()).statusCode()).isEqualTo(401);
	}

	@Test
	void a_page_of_somebody_else_cannot_use_access() throws Exception {
		var elsewhere = HttpRequest.newBuilder(knocking(tokens.access(), LIST_STORIES), (_, _) -> true).header("Origin", "https://evil.example").build();

		assertThat(stranger.send(elsewhere, BodyHandlers.ofString()).statusCode()).isEqualTo(403);
	}

	private Tokens renew() throws Exception {
		var answer = flow.renew(clientId, tokens.refresh());
		assertThat(answer.getStatus()).isEqualTo(200);
		var body = JsonPath.parse(answer.getContentAsString());
		return new Tokens(body.read("$.access_token"), body.read("$.refresh_token"));
	}

	private McpSyncClient client(Tokens access) {
		var transport = HttpClientStreamableHttpTransport.builder("http://localhost:" + port).endpoint("/mcp")
				.httpRequestCustomizer((request, _, _, _, _) -> request.header("Authorization", "Bearer " + access.access())).build();
		var client = McpClient.sync(transport).build();
		client.initialize();
		return client;
	}

	private static String call(McpSyncClient client, String tool, Map<String, Object> input) {
		var result = client.callTool(CallToolRequest.builder(tool).arguments(input).build());
		var text = ((TextContent) result.content().getFirst()).text();
		assertThat(result.isError()).as(text).isNotEqualTo(true);
		return text;
	}

	private static String suggest(McpSyncClient client, String tool, Map<String, Object> input) {
		var receipt = call(client, tool, input);
		var id = JsonPath.<String>read(receipt, "$.suggestionId");
		assertThat(JsonPath.<String>read(receipt, "$.link")).isEqualTo("http://localhost/suggestions/" + id);
		return id;
	}

	private JsonNode keep(String suggestion) throws Exception {
		return api("POST", "/suggestions/" + suggestion + "/keep", api("GET", "/suggestions/" + suggestion, null));
	}

	private HttpResponse<String> knock(String access, String body) throws Exception {
		return stranger.send(knocking(access, body), BodyHandlers.ofString());
	}

	private HttpRequest knocking(String access, String body) {
		var request = HttpRequest.newBuilder(address("/mcp")).header("Content-Type", "application/json")
				.header("Accept", "application/json, text/event-stream").POST(BodyPublishers.ofString(body));
		if (access != null) {
			request.header("Authorization", "Bearer " + access);
		}
		return request.build();
	}

	private JsonNode api(String method, String path, Object body) throws Exception {
		var response = send(method, path, body);
		assertThat(response.statusCode()).as(method + " " + path + " " + response.body()).isBetween(200, 299);
		return response.body().isEmpty() ? json.nullNode() : json.readTree(response.body());
	}

	private HttpResponse<String> send(String method, String path, Object body) throws Exception {
		var request = HttpRequest.newBuilder(address("/api" + path)).header("Content-Type", "application/json")
				.method(method, body == null ? BodyPublishers.noBody() : BodyPublishers.ofString(json.writeValueAsString(body)));
		cookies.getCookieStore().getCookies().stream().filter(cookie -> cookie.getName().equals("XSRF-TOKEN")).map(HttpCookie::getValue)
				.forEach(token -> request.header("X-XSRF-TOKEN", token));
		return browser.send(request.build(), BodyHandlers.ofString());
	}

	private URI address(String path) {
		return URI.create("http://localhost:" + port + path);
	}

	private static List<String> names(JsonNode list) {
		return Stream.iterate(0, index -> index < list.size(), index -> index + 1).map(index -> list.get(index).get("name").asString()).toList();
	}

	private static Map<String, Object> person(String name) {
		return Map.ofEntries(entry("name", name), entry("role", "Smuggler"), entry("wants", "A way out"), entry("fears", "Water"),
				entry("look", "Tall"), entry("voice", "Low"), entry("hello", "You again."), entry("ask", List.of()), entry("push", List.of()),
				entry("never", "That she was there"), entry("sheet", Map.of("body", "4")));
	}

	private static Map<String, Object> scene(String name, String... people) {
		return Map.of("name", name, "place", "Docks", "mood", "INDUSTRIAL", "readAloud", List.of("Rain."),
				"lookCloser", List.of(), "moments", List.of(), "people", List.of(people));
	}
}
